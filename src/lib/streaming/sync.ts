import type { HistoryEntry, Project, ReviewFile } from "../schema";
import { isOut } from "../schema";
import type { Provider, RegionCheck, StreamingFile, StreamingRecord } from "./schema";

/**
 * Refreshes data/streaming.json. Runs from `pnpm streaming` (scripts/streaming.mts).
 *
 * Sources, all used within their terms:
 *  - Wikidata (CC0 open data, public API): each service's own title id for a film or series, which
 *    gives a direct title page. Wikidata says nothing about countries, so these are "listings".
 *  - TMDB's watch-provider API (data supplied by JustWatch), only when TMDB_API_KEY is set: how a
 *    title is offered in each supported country. These are the only "verified" regional records.
 *  - Optional link check (--check-links): one request per title page, to catch dead links. It reads
 *    no catalogue data. Pages that redirect elsewhere or refuse automated requests are marked
 *    "unverifiable", not broken.
 *
 * Nothing is deleted silently: a listing or regional offer that disappears is kept, marked
 * needs-review and queued for review; dead links are hidden from pages and queued too.
 */

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Wikidata properties holding each service's title id, with the page they open. */
const WIKIDATA: { provider: string; prop: string; url: (id: string, tv: boolean) => string; kind?: "movie" | "tv" }[] = [
  { provider: "jiohotstar", prop: "P11049", url: (id) => `https://www.hotstar.com/in/${id}` },
  { provider: "disney-plus", prop: "P13902", url: (id) => `https://www.disneyplus.com/browse/${id}` },
  { provider: "disney-plus", prop: "P7595", url: (id) => `https://www.disneyplus.com/movies/wd/${id}`, kind: "movie" },
  { provider: "disney-plus", prop: "P7596", url: (id) => `https://www.disneyplus.com/series/wp/${id}`, kind: "tv" },
  { provider: "netflix", prop: "P1874", url: (id) => `https://www.netflix.com/title/${id}` },
  { provider: "prime-video", prop: "P14440", url: (id) => `https://www.primevideo.com/detail/${id}` },
  { provider: "prime-video", prop: "P14462", url: (id) => `https://www.primevideo.com/detail/${id}` },
  { provider: "prime-video", prop: "P8055", url: (id) => `https://www.amazon.com/gp/video/detail/${id}` },
  { provider: "apple-tv", prop: "P9586", url: (id) => `https://tv.apple.com/movie/${id}`, kind: "movie" },
  { provider: "apple-tv", prop: "P9751", url: (id) => `https://tv.apple.com/show/${id}`, kind: "tv" },
  {
    provider: "google-play",
    prop: "P6562",
    url: (id, tv) => (tv ? `https://play.google.com/store/tv/show?id=${id}` : `https://play.google.com/store/movies/details?id=${id}`),
  },
  { provider: "hulu", prop: "P6466", url: (id) => `https://www.hulu.com/movie/${id}`, kind: "movie" },
  { provider: "hulu", prop: "P6467", url: (id) => `https://www.hulu.com/series/${id}`, kind: "tv" },
  { provider: "max", prop: "P8298", url: (id) => `https://www.hbomax.com/${id}` },
  { provider: "sonyliv", prop: "P9465", url: (id) => `https://www.sonyliv.com/shows/${id}`, kind: "tv" },
];
const TMDB_MOVIE = "P4947";
const TMDB_TV = "P4983";
const PART_OF_SERIES = "P179";

/** TMDB provider names → this database's provider ids. Others get an entry of their own. */
const TMDB_NAMES: Record<string, string> = {
  netflix: "netflix",
  "netflix basic with ads": "netflix",
  "netflix standard with ads": "netflix",
  "disney plus": "disney-plus",
  "disney+": "disney-plus",
  hotstar: "jiohotstar",
  jiohotstar: "jiohotstar",
  "jio hotstar": "jiohotstar",
  "amazon prime video": "prime-video",
  "amazon prime video with ads": "prime-video",
  "amazon video": "prime-video",
  "apple tv": "apple-tv",
  "apple tv store": "apple-tv",
  "google play movies": "google-play",
  "google tv": "google-play",
  hulu: "hulu",
  max: "max",
  "hbo max": "max",
  "sony liv": "sonyliv",
  sonyliv: "sonyliv",
};

const isTv = (p: Project) => p.type === "series" || (p.type === "animated" && !/min$/.test(p.runtime)) || p.type === "short";
const UA = "MCU-Explorer-sync/1.0 (fan site; streaming listings)";
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export interface StreamingSyncOptions {
  today: string;
  now: string;
  fetcher?: Fetcher;
  /** TMDB key or v4 token; regional data is skipped without one. */
  tmdbKey?: string;
  checkLinks?: boolean;
  /** Country the link check runs from (e.g. "IN", "US"); a 404 then only hides the link there. */
  checkFrom?: string;
  /** Pause between link checks, ms (polite pacing). */
  linkDelay?: number;
  log?: (line: string) => void;
}

export interface StreamingSyncResult {
  file: StreamingFile;
  history: HistoryEntry[];
  review: ReviewFile;
  summary: { titles: number; listings: number; regional: number; added: number; changed: number; flagged: number; brokenLinks: number; tmdb: boolean };
}

type Claims = Record<string, { mainsnak: { datavalue?: { value: unknown } }; rank: string }[]>;

async function json(fetcher: Fetcher, url: string, init?: RequestInit): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetcher(url, { ...init, headers: { "User-Agent": UA, ...(init?.headers ?? {}) } });
    if (res.status === 429 && attempt < 3) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
    return res.json();
  }
}

const chunks = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** First usable string value of a property: preferred rank first, never deprecated. */
function claim(claims: Claims, prop: string): string | null {
  const list = (claims[prop] ?? []).filter((c) => c.rank !== "deprecated");
  const best = list.find((c) => c.rank === "preferred") ?? list[0];
  const v = best?.mainsnak.datavalue?.value;
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && "id" in v && typeof (v as { id: unknown }).id === "string") return (v as { id: string }).id;
  return null;
}

async function wikidataItems(fetcher: Fetcher, projects: Project[], known: StreamingFile["titles"]) {
  // 1. Project → Wikidata item, through the project's English Wikipedia article (stored once found).
  const need = projects.filter((p) => p.wikipedia && !known[p.id]);
  const found: Record<string, string> = {};
  for (const batch of chunks(need, 50)) {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({ action: "query", prop: "pageprops", ppprop: "wikibase_item", redirects: "1", format: "json", titles: batch.map((p) => p.wikipedia!).join("|") }).toString();
    const data = (await json(fetcher, url.toString())) as {
      query: { pages: Record<string, { title: string; pageprops?: { wikibase_item?: string } }>; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] };
    };
    const rename = new Map([...(data.query.normalized ?? []), ...(data.query.redirects ?? [])].map((r) => [r.from, r.to]));
    const byTitle = new Map(Object.values(data.query.pages).map((pg) => [pg.title, pg.pageprops?.wikibase_item]));
    for (const p of batch) {
      let t = p.wikipedia!;
      for (let i = 0; i < 3 && rename.has(t); i++) t = rename.get(t)!;
      const q = byTitle.get(t);
      if (q) found[p.id] = q;
    }
  }
  const titles: StreamingFile["titles"] = { ...known };
  for (const [id, q] of Object.entries(found)) titles[id] = { wikidata: q };

  // 2. Claims for every item (and the series a season item belongs to).
  const claimsOf = new Map<string, Claims>();
  const load = async (ids: string[]) => {
    for (const batch of chunks(ids.filter((q) => !claimsOf.has(q)), 50)) {
      const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&props=claims&format=json&ids=${batch.join("|")}`;
      const data = (await json(fetcher, url)) as { entities: Record<string, { claims?: Claims }> };
      for (const [q, e] of Object.entries(data.entities)) claimsOf.set(q, e.claims ?? {});
    }
  };
  await load([...new Set(Object.values(titles).map((t) => t.wikidata))]);
  const parents = new Map<string, string>();
  for (const [q, c] of claimsOf) {
    const has = WIKIDATA.some((w) => claim(c, w.prop));
    const parent = claim(c, PART_OF_SERIES);
    if (!has && parent) parents.set(q, parent);
  }
  await load([...new Set(parents.values())]);
  return { titles, claimsOf, parents };
}

const recordId = (project: string, provider: string, country: string | null, type: string | null) => [project, provider, country ?? "listing", type ?? ""].filter(Boolean).join(":");

export async function syncStreaming(
  projects: Project[],
  file: StreamingFile,
  historyIn: HistoryEntry[],
  reviewIn: ReviewFile,
  opts: StreamingSyncOptions,
): Promise<StreamingSyncResult> {
  const fetcher = opts.fetcher ?? fetch;
  const log = opts.log ?? (() => {});
  const history = [...historyIn];
  const review: ReviewFile = { ...reviewIn, unverified: [...reviewIn.unverified] };
  const providers = new Map(file.providers.map((p) => [p.id, { ...p }]));
  const before = new Map(file.records.map((r) => [r.id, r]));
  const next = new Map<string, StreamingRecord>();
  let seq = history.filter((h) => h.id.startsWith(`stream-${opts.today}-`)).length;
  const summary = { titles: 0, listings: 0, regional: 0, added: 0, changed: 0, flagged: 0, brokenLinks: 0, tmdb: !!opts.tmdbKey };
  const firstImport = !file.records.some((r) => r.source === "wikidata");
  const logChange = (e: Omit<HistoryEntry, "id" | "at" | "origin" | "entity">) => {
    history.push({ id: `stream-${opts.today}-${String(++seq).padStart(4, "0")}`, at: opts.now, origin: "sync", entity: "availability", ...e });
  };
  const flag = (ref: string, claimText: string, reason: string) => {
    summary.flagged++;
    if (!review.unverified.some((u) => u.ref === ref && u.claim === claimText)) review.unverified.push({ ref, claim: claimText, reason });
  };
  const keep = (r: StreamingRecord) => {
    const old = before.get(r.id);
    if (old?.linkCheck && old.url === r.url) r.linkCheck = old.linkCheck;
    next.set(r.id, r);
    if (!old) {
      summary.added++;
      if (!firstImport) logChange({ kind: "added", ref: r.project, field: r.provider, next: r.country ? `${r.country}: ${r.type}` : "listing", source: r.sourceUrl });
    } else if (old.url !== r.url || old.type !== r.type || old.verification !== r.verification) {
      summary.changed++;
      logChange({ kind: "changed", ref: r.project, field: `${r.provider}${r.country ? ` (${r.country})` : ""}`, previous: { url: old.url, type: old.type, verification: old.verification }, next: { url: r.url, type: r.type, verification: r.verification }, source: r.sourceUrl });
    }
  };

  // ---------------------------------------------------------------- Wikidata listings
  const out = projects.filter((p) => isOut(p));
  const { titles, claimsOf, parents } = await wikidataItems(fetcher, projects, file.titles);
  for (const p of projects) {
    const t = titles[p.id];
    if (!t) continue;
    summary.titles++;
    let c = claimsOf.get(t.wikidata) ?? {};
    let via: string | undefined;
    const parent = parents.get(t.wikidata);
    if (parent && claimsOf.has(parent)) {
      c = claimsOf.get(parent)!;
      via = parent;
    }
    t.via = via;
    const tvId = claim(c, TMDB_TV);
    const movieId = claim(c, TMDB_MOVIE);
    const tmdb = isTv(p) ? (tvId ? `tv/${tvId}` : movieId && `movie/${movieId}`) : movieId ? `movie/${movieId}` : tvId && `tv/${tvId}`;
    if (tmdb) t.tmdb = tmdb;
    if (!isOut(p)) continue;
    const tv = isTv(p);
    const seen = new Set<string>();
    for (const w of WIKIDATA) {
      if (seen.has(w.provider)) continue;
      if (w.kind && w.kind !== (tv ? "tv" : "movie")) continue;
      const value = claim(c, w.prop);
      if (!value) continue;
      seen.add(w.provider);
      const item = via ?? t.wikidata;
      keep({
        id: recordId(p.id, w.provider, null, null),
        project: p.id,
        provider: w.provider,
        country: null,
        type: null,
        url: w.url(value, tv),
        urlKind: "direct",
        status: "listed",
        verification: "listed",
        source: "wikidata",
        sourceUrl: `https://www.wikidata.org/wiki/${item}#${w.prop}`,
        checked: opts.today,
        ...(via ? { note: "Series page (the season has no listing of its own)" } : {}),
      });
      summary.listings++;
    }
  }

  // ---------------------------------------------------------------- TMDB regional availability
  const regionChecks: RegionCheck[] = file.regionChecks.filter((c) => c.source !== "tmdb");
  if (opts.tmdbKey) {
    const regions = new Set(file.regions.map(([c]) => c));
    const bearer = opts.tmdbKey.startsWith("eyJ");
    for (const p of out) {
      const ref = titles[p.id]?.tmdb;
      if (!ref) continue;
      const url = new URL(`https://api.themoviedb.org/3/${ref}/watch/providers`);
      if (!bearer) url.searchParams.set("api_key", opts.tmdbKey);
      let data: { results: Record<string, { link?: string } & Record<string, { provider_name: string; logo_path?: string | null }[] | string | undefined>> };
      try {
        data = (await json(fetcher, url.toString(), bearer ? { headers: { Authorization: `Bearer ${opts.tmdbKey}` } } : undefined)) as typeof data;
      } catch (e) {
        log(`tmdb ${p.id}: ${(e as Error).message}`);
        // Keep the last known regional data for this title rather than dropping it on a failed request.
        for (const r of before.values()) if (r.project === p.id && r.source === "tmdb") next.set(r.id, r);
        regionChecks.push(...file.regionChecks.filter((c) => c.project === p.id && c.source === "tmdb"));
        continue;
      }
      for (const country of regions) {
        regionChecks.push({ project: p.id, country, source: "tmdb", checked: opts.today });
        const here = data.results[country];
        if (!here) continue;
        const listingUrl = (provider: string) => next.get(recordId(p.id, provider, null, null))?.url;
        const typed: [keyof typeof here, StreamingRecord["type"]][] = [
          ["flatrate", "subscription"],
          ["free", "free"],
          ["ads", "free"],
          ["rent", "rent"],
          ["buy", "buy"],
        ];
        for (const [key, type] of typed) {
          const list = here[key];
          if (!Array.isArray(list)) continue;
          for (const entry of list) {
            const name = entry.provider_name;
            const id = TMDB_NAMES[name.toLowerCase()] ?? slug(name);
            if (!providers.has(id))
              providers.set(id, { id, name, short: name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?", color: "#8b8fa3", logo: null, model: "mixed", regions: [], homepage: "https://www.themoviedb.org/" });
            const prov = providers.get(id)!;
            if (!prov.logo && entry.logo_path) prov.logo = `https://image.tmdb.org/t/p/w92${entry.logo_path}`;
            const direct = listingUrl(id);
            const rid = recordId(p.id, id, country, type);
            if (next.has(rid)) continue;
            keep({
              id: rid,
              project: p.id,
              provider: id,
              country,
              type,
              url: direct ?? (typeof here.link === "string" ? here.link : `https://www.themoviedb.org/${ref}/watch?locale=${country}`),
              urlKind: direct ? "direct" : "aggregator",
              status: "available",
              verification: "verified",
              source: "tmdb",
              sourceUrl: `https://www.themoviedb.org/${ref}/watch?locale=${country}`,
              checked: opts.today,
            });
            summary.regional++;
          }
        }
      }
    }
  } else {
    // No key: regional data from earlier runs is kept as it was (with its own checked date).
    for (const r of before.values()) if (r.source === "tmdb") next.set(r.id, r);
    regionChecks.push(...file.regionChecks.filter((c) => c.source === "tmdb"));
  }

  // ---------------------------------------------------------------- vanished records: keep, flag
  for (const old of before.values()) {
    if (next.has(old.id) || old.source === "manual") {
      if (old.source === "manual") next.set(old.id, old);
      continue;
    }
    const kept: StreamingRecord = { ...old, verification: "needs-review" };
    next.set(old.id, kept);
    const where = old.country ? `in ${old.country} (${old.type})` : "(listing)";
    if (old.verification !== "needs-review") {
      logChange({ kind: "flagged", ref: old.project, field: old.provider, previous: old.verification, next: "needs-review", source: old.sourceUrl, note: `No longer reported ${where}; kept for review.` });
      flag(old.project, `Streaming: ${old.provider} ${where}`, "No longer reported by its source on the last refresh. Hidden from availability until reviewed.");
    }
  }

  // ---------------------------------------------------------------- link check
  if (opts.checkLinks) {
    const providerHost = (u: string) => new URL(u).hostname.replace(/^www\./, "").split(".").slice(-2).join(".");
    const urls = [...new Set([...next.values()].filter((r) => r.urlKind === "direct" && r.verification !== "needs-review").map((r) => r.url))];
    const results = new Map<string, NonNullable<StreamingRecord["linkCheck"]>>();
    for (const u of urls) {
      let res: Response | null = null;
      try {
        res = await fetcher(u, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; MCU-Explorer link check)" } });
      } catch {
        res = null;
      }
      const final = res?.url || u;
      const status: NonNullable<StreamingRecord["linkCheck"]> =
        !res
          ? { status: "unverifiable", checked: opts.today, note: "No response" }
          : res.status === 404 || res.status === 410
            ? { status: "missing", ...(opts.checkFrom ? { from: opts.checkFrom } : {}), checked: opts.today, note: `HTTP ${res.status}${opts.checkFrom ? ` from ${opts.checkFrom}` : ""}` }
            : !res.ok
              ? { status: "unverifiable", checked: opts.today, note: `HTTP ${res.status}` }
              : providerHost(final) !== providerHost(u)
                ? { status: "unverifiable", checked: opts.today, note: `Redirected to ${new URL(final).hostname} from the checking location` }
                : { status: "ok", checked: opts.today };
      results.set(u, status);
      if (opts.linkDelay) await new Promise((r) => setTimeout(r, opts.linkDelay));
    }
    for (const r of next.values()) {
      const lc = results.get(r.url);
      if (!lc) continue;
      if (lc.status === "missing" && !(r.linkCheck?.status === "missing" && r.linkCheck.from === lc.from)) {
        summary.brokenLinks++;
        const where = lc.from ? `from ${lc.from}` : "";
        logChange({ kind: "flagged", ref: r.project, field: r.provider, previous: r.linkCheck?.status ?? "unchecked", next: `not found ${where}`.trim(), source: r.url, note: lc.note });
        flag(
          r.project,
          `Streaming link: ${r.provider} ${r.url}`,
          `Title page not found ${where} (${lc.note}). It may not be offered there, or the link may be dead. Hidden ${lc.from ? `for ${lc.from}` : "everywhere"} until reviewed; set linkCheck.status to "broken" if it is gone everywhere.`,
        );
      }
      r.linkCheck = lc;
    }
  }

  if (firstImport && summary.listings)
    logChange({ kind: "added", ref: "streaming", field: "listings", next: `${summary.listings} service listings for ${summary.titles} titles`, source: "https://www.wikidata.org/", note: "First import of direct title links from Wikidata." });

  const records = [...next.values()].sort((a, b) => a.project.localeCompare(b.project) || a.id.localeCompare(b.id));
  return {
    file: { ...file, lastChecked: opts.today, providers: [...providers.values()], titles, records, regionChecks: regionChecks.sort((a, b) => a.project.localeCompare(b.project) || a.country.localeCompare(b.country)) },
    history,
    review,
    summary,
  };
}

export type { Provider };
