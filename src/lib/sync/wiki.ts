/**
 * Minimal, dependency-free access to Wikipedia via the MediaWiki API, plus parsers for the
 * templates the sync pipeline reads (infoboxes, episode lists, date templates).
 *
 * Wikipedia is used as a structured *reference* source: it can confirm or flag data, but the
 * merge rules never let it silently replace values that came from an official source.
 * Marvel.com blocks automated clients, so official sources are curated by hand.
 */

const API = "https://en.wikipedia.org/w/api.php";
const USER_AGENT = "mcu-explorer-sync/1.0 (unofficial fan project; respects API rate limits)";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface WikiPage {
  /** Title as requested. */
  requested: string;
  /** Title after redirects. */
  title: string;
  url: string;
  wikitext: string | null;
  revisionTimestamp: string | null;
}

/** Fetches wikitext for up to 50 titles per request, following redirects, with polite backoff. */
export async function fetchPages(titles: string[], opts: { delayMs?: number } = {}): Promise<Map<string, WikiPage>> {
  const out = new Map<string, WikiPage>();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 20) {
    const batch = unique.slice(i, i + 20);
    const url = new URL(API);
    url.search = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      redirects: "1",
      prop: "revisions",
      rvprop: "content|timestamp",
      rvslots: "main",
      titles: batch.join("|"),
    }).toString();
    let res: Response | undefined;
    for (let attempt = 0; attempt < 6; attempt++) {
      res = await fetch(url, { headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT } });
      if (res.status !== 429 && res.status < 500) break;
      const wait = Number(res.headers.get("retry-after")) || 5 * (attempt + 1);
      await sleep(wait * 1000);
    }
    if (!res?.ok) throw new Error(`Wikipedia API responded ${res?.status}`);
    const body = (await res.json()) as {
      query?: {
        normalized?: { from: string; to: string }[];
        redirects?: { from: string; to: string }[];
        pages?: {
          title: string;
          missing?: boolean;
          revisions?: { timestamp: string; slots: { main: { content: string } } }[];
        }[];
      };
    };
    const q = body.query ?? {};
    const resolve = (t: string) => {
      let cur = t;
      for (const n of q.normalized ?? []) if (n.from === cur) cur = n.to;
      for (const r of q.redirects ?? []) if (r.from === cur) cur = r.to;
      return cur;
    };
    const byTitle = new Map((q.pages ?? []).map((p) => [p.title, p]));
    for (const requested of batch) {
      const title = resolve(requested);
      const page = byTitle.get(title);
      const rev = page && !page.missing ? page.revisions?.[0] : undefined;
      out.set(requested, {
        requested,
        title,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
        wikitext: rev?.slots.main.content ?? null,
        revisionTimestamp: rev?.timestamp ?? null,
      });
    }
    await sleep(opts.delayMs ?? 1200);
  }
  return out;
}

/** Article titles in a category (namespace 0 only), following continuation. */
export async function fetchCategoryMembers(category: string): Promise<string[]> {
  const out: string[] = [];
  let cont: string | undefined;
  do {
    const url = new URL(API);
    url.search = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      list: "categorymembers",
      cmtitle: `Category:${category}`,
      cmnamespace: "0",
      cmlimit: "500",
      ...(cont ? { cmcontinue: cont } : {}),
    }).toString();
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`Wikipedia API responded ${res.status}`);
    const body = (await res.json()) as {
      query?: { categorymembers?: { title: string }[] };
      continue?: { cmcontinue?: string };
    };
    out.push(...(body.query?.categorymembers ?? []).map((m) => m.title));
    cont = body.continue?.cmcontinue;
    await sleep(800);
  } while (cont);
  return out;
}

// ---------------------------------------------------------------- template parsing

export interface Template {
  name: string;
  /** Named parameters (lower-cased keys) and positional ones as "1", "2", … */
  params: Record<string, string>;
  /** Offsets in the comment-stripped source text. */
  start: number;
  end: number;
}

/** Index of the "}}" closing the template that opens at `start`, honouring nesting. */
function templateEnd(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    if (text[i] === "{" && text[i + 1] === "{") {
      depth++;
      i++;
    } else if (text[i] === "}" && text[i + 1] === "}") {
      depth--;
      i++;
      if (depth === 0) return i + 1;
    }
  }
  return text.length;
}

/** Splits a template body on top-level pipes (not inside nested templates or links). */
function splitTop(body: string): string[] {
  const parts: string[] = [];
  let depthT = 0;
  let depthL = 0;
  let cur = "";
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    const delta = { "{{": [1, 0], "}}": [-1, 0], "[[": [0, 1], "]]": [0, -1] }[two];
    if (delta) {
      depthT += delta[0];
      depthL += delta[1];
      cur += two;
      i++;
    } else if (body[i] === "|" && depthT === 0 && depthL === 0) {
      parts.push(cur);
      cur = "";
    } else cur += body[i];
  }
  parts.push(cur);
  return parts;
}

/** Finds every occurrence of templates whose name matches `name` (case-insensitive). */
export function findTemplates(text: string, name: RegExp): Template[] {
  const clean = stripComments(text);
  const out: Template[] = [];
  const re = /\{\{\s*([^|{}\n]+?)\s*(?=\||\}\})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    if (!name.test(m[1].trim())) continue;
    const end = templateEnd(clean, m.index);
    const inner = clean.slice(m.index + 2, end - 2);
    const [head, ...rest] = splitTop(inner);
    const params: Record<string, string> = {};
    let positional = 0;
    for (const part of rest) {
      const eq = part.indexOf("=");
      const key = eq > -1 ? part.slice(0, eq).trim() : "";
      if (eq > -1 && /^[\w\s-]+$/.test(key)) params[key.toLowerCase().replace(/\s+/g, "_")] = part.slice(eq + 1).trim();
      else params[String(++positional)] = part.trim();
    }
    out.push({ name: head.trim(), params, start: m.index, end });
    re.lastIndex = m.index + 2;
  }
  return out;
}

export function stripComments(text: string) {
  return text.replace(/<!--[\s\S]*?-->/g, "");
}

/** Wikitext → plain text: drops refs, footnotes and markup, keeps link labels. */
export function plain(text: string | undefined): string {
  if (!text) return "";
  let s = stripComments(text)
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<br\s*\/?>/gi, ", ");
  // Unwrap simple formatting templates, drop the rest (footnotes, citations…).
  for (let guard = 0; guard < 6 && /\{\{/.test(s); guard++) {
    s = s.replace(/\{\{\s*(?:nowrap|nobr|small|lang\|[\w-]+|sic)\s*\|([^{}]*)\}\}/gi, "$1");
    s = s.replace(/\{\{\s*(?:plainlist|ubl|unbulleted list|hlist|flatlist)\s*\|([^{}]*)\}\}/gi, (_, x) =>
      x.split("|").join(", "),
    );
    s = s.replace(/\{\{[^{}]*\}\}/g, "");
  }
  s = s
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:[^\s\]]+\s([^\]]*)\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&ndash;/g, "–")
    .replace(/^\s*\*\s*/gm, "")
    .replace(/\n+/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/(,\s*)+/g, ", ")
    .replace(/^[,\s]+|[,\s]+$/g, "");
  return s;
}

const pad = (n: string | number) => String(n).padStart(2, "0");

/** All ISO dates found in date templates ({{Start date}}, {{Film date}}, …) in a value. */
export function datesIn(value: string | undefined): { date: string; place?: string }[] {
  if (!value) return [];
  const out: { date: string; place?: string }[] = [];
  for (const t of findTemplates(value, /^(start date|film date|start date and age|end date|dts|release date)$/i)) {
    const nums = Object.keys(t.params)
      .filter((k) => /^\d+$/.test(k))
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => t.params[k]);
    if (/^film date$/i.test(t.name)) {
      // {{Film date|Y|M|D|Place|Y|M|D|Place…}}
      for (let i = 0; i + 2 < nums.length;) {
        if (!/^\d{4}$/.test(nums[i])) {
          i++;
          continue;
        }
        const [y, m, d] = nums.slice(i, i + 3);
        const place = nums[i + 3] && !/^\d{4}$/.test(nums[i + 3]) ? plain(nums[i + 3]) : undefined;
        if (/^\d{1,2}$/.test(m ?? "") && /^\d{1,2}$/.test(d ?? ""))
          out.push({ date: `${y}-${pad(m)}-${pad(d)}`, place });
        i += place ? 4 : 3;
      }
    } else if (/^\d{4}$/.test(nums[0] ?? "") && nums[1] && nums[2]) {
      out.push({ date: `${nums[0]}-${pad(nums[1])}-${pad(nums[2])}` });
    }
  }
  return out;
}

/** The US release date where listed, otherwise the earliest date found. */
export function usDate(value: string | undefined): string | null {
  const ds = datesIn(value);
  if (!ds.length) return null;
  const us = ds.find((d) => d.place && /united states|u\.s\./i.test(d.place));
  return (us ?? ds.slice().sort((a, b) => a.date.localeCompare(b.date))[0]).date;
}

export interface Infobox {
  kind: "film" | "television" | "other";
  params: Record<string, string>;
}

export function parseInfobox(wikitext: string): Infobox | null {
  const t = findTemplates(wikitext, /^infobox\b/i)[0];
  if (!t) return null;
  const kind = /film/i.test(t.name) ? "film" : /television|tv/i.test(t.name) ? "television" : "other";
  return { kind, params: t.params };
}

export interface ParsedEpisode {
  overall: number | null;
  number: number | null;
  title: string;
  date: string | null;
  directedBy: string;
  writtenBy: string;
  /** Heading of the page section the episode is listed under, e.g. "Season 2 (2026)". */
  section: string;
}

const num = (v?: string) => {
  const m = plain(v).match(/\d+/);
  return m ? Number(m[0]) : null;
};

/**
 * Episodes from {{Episode list}} templates, in page order. Skips tables that list podcasts or
 * web videos, and expands multi-part entries (EpisodeNumber_1, Title_2, …) into one episode each.
 */
export function parseEpisodes(wikitext: string): ParsedEpisode[] {
  const text = stripComments(wikitext);
  const skip = findTemplates(text, /^episode table$/i)
    .filter((t) =>
      /pod|youtube|web series/i.test(`${t.params.anchor ?? ""} ${t.params.titlet ?? ""} ${t.params.caption ?? ""}`),
    )
    .map((t) => [t.start, t.end] as const);
  const headings = [...text.matchAll(/^(={2,4})\s*(.+?)\s*\1\s*$/gm)].map((m) => ({
    at: m.index!,
    title: plain(m[2]),
  }));
  const sectionAt = (pos: number) => headings.filter((h) => h.at < pos).at(-1)?.title ?? "";

  const out: ParsedEpisode[] = [];
  for (const t of findTemplates(text, /^episode list(\/sublist)?$/i)) {
    if (skip.some(([a, b]) => t.start > a && t.start < b)) continue;
    const p = t.params;
    // Separate episodes are marked by suffixed numbers or air dates. Suffixed titles alone
    // (Title_1, Title_2) are segments of a single episode.
    const parts = Math.max(
      1,
      ...Object.keys(p)
        .map((k) => k.match(/^(?:episodenumber2?|originalairdate|releasedate|airdate)_(\d+)$/)?.[1])
        .filter(Boolean)
        .map(Number),
    );
    const segments = Object.keys(p)
      .filter((k) => /^title_\d+$/.test(k))
      .sort()
      .map((k) => plain(p[k]).replace(/^"|"$/g, "").trim());
    for (let i = 1; i <= parts; i++) {
      const get = (key: string) => (parts > 1 ? (p[`${key}_${i}`] ?? p[key]) : p[key]);
      let title = plain(get("title")).replace(/^"|"$/g, "").trim();
      if (parts === 1 && !title && segments.length) title = segments.join(" / ");
      else if (parts > 1 && !p[`title_${i}`] && title) title = `${title} – Part ${i}`;
      out.push({
        overall: num(get("episodenumber")),
        number: num(get("episodenumber2")) ?? num(get("episodenumber")),
        title,
        date: datesIn(get("originalairdate") ?? get("releasedate") ?? get("airdate"))[0]?.date ?? null,
        directedBy: plain(get("directedby")),
        writtenBy: plain(get("writtenby")),
        section: sectionAt(t.start),
      });
    }
  }
  return out;
}

/** Titles linked in italics in wikitext, e.g. ''[[Iron Man (2008 film)|Iron Man]]'' → "Iron Man". */
export function italicLinkTitles(wikitext: string): { page: string; label: string }[] {
  const out: { page: string; label: string }[] = [];
  const re = /''\[\[([^\]|]+)(?:\|([^\]]+))?\]\]''/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(stripComments(wikitext)))) out.push({ page: m[1].trim(), label: (m[2] ?? m[1]).trim() });
  return out;
}

export function minutes(value: string | undefined): number | null {
  const m = plain(value).match(/(\d+)\s*min/i);
  return m ? Number(m[1]) : null;
}
