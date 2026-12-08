/**
 * Step 1 of `pnpm artwork`: resolves artwork for every project and actor and writes the
 * centralized artwork database, data/artwork.json. Downloading and validation are separate steps
 * (download-artwork.mjs, validate-artwork.mjs).
 *
 * Projects: the lead image of the project's own English Wikipedia article (the `wikipedia` field
 * on each project record), which for films and series is the official release poster, hosted by
 * Wikipedia as non-free promotional artwork. Rules, so nothing is guessed or reused:
 *  - Only the project's own article counts. A season, special or spin-off whose article is its
 *    parent's never borrows the parent's poster.
 *  - The image must be portrait (a poster): logos, title cards and stills in landscape are rejected.
 *  - One file is never assigned to two projects.
 *  - With TMDB_API_KEY set (server-side only), TMDB's poster fills gaps and its backdrop is added;
 *    such artwork stays "unverified" until reviewed.
 * Verification comes from data/artwork-review.json: a person (or reviewer) looked at the image and
 * confirmed it is the right project. A review only applies to the exact file it reviewed.
 *
 * Actors: unchanged — the lead image of the actor's article, for character portraits.
 */
import { readFileSync, writeFileSync } from "node:fs";

const UA = { "User-Agent": "mcu-explorer-artwork-script/1.0 (fan project)" };
const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const projects = ["mcu-films", "mcu-series", "legacy", "upcoming"].flatMap((f) => read(`projects/${f}.json`));
const characters = read("characters.json");
const review = read("artwork-review.json");
/** Official vertical cards from Marvel.com, used only where Wikipedia has no vertical poster. */
const official = read("artwork-official.json").projects;
const previous = read("artwork.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Article to use instead of the project's `wikipedia` field (null: none). */
const PAGE_OVERRIDES = {};

/** Why a project has no artwork when its article offers none, by status. */
const NOT_RELEASED = ["announced", "in-development", "in-production", "post-production", "upcoming", "rumoured", "cancelled"];
const missingReason = (p, why) =>
  NOT_RELEASED.includes(p.status) ? `No official poster released yet${why ? ` (${why})` : ""}.` : `No dedicated official artwork found in the available sources${why ? ` (${why})` : ""}.`;

async function wiki(params) {
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok) return (await res.json()).query ?? {};
    if (res.status !== 429 || attempt === 5) throw new Error(`Wikipedia responded ${res.status}`);
    const wait = Number(res.headers.get("retry-after")) || 5 * (attempt + 1);
    console.error(`rate limited, waiting ${wait}s`);
    await sleep(wait * 1000);
  }
}

/** Lead image (original file) of each article, following redirects. */
async function leadImages(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40);
    const q = await wiki({ action: "query", redirects: "1", prop: "pageimages|pageprops|description", piprop: "original|name", pilicense: "any", ppprop: "disambiguation", titles: batch.join("|") });
    const resolve = new Map(batch.map((t) => [t, t]));
    for (const n of q.normalized ?? []) for (const [k, v] of resolve) if (v === n.from) resolve.set(k, n.to);
    for (const r of q.redirects ?? []) for (const [k, v] of resolve) if (v === r.from) resolve.set(k, r.to);
    const pages = new Map((q.pages ?? []).map((p) => [p.title, p]));
    for (const [asked, final] of resolve) {
      const p = pages.get(final);
      if (!p || p.missing) out.set(asked, { page: final, missing: true });
      else
        out.set(asked, {
          page: p.title,
          redirected: final !== asked,
          disambiguation: p.pageprops?.disambiguation !== undefined,
          description: p.description ?? "",
          file: p.pageimage ? `File:${p.pageimage.replace(/_/g, " ")}` : null,
          url: p.original?.source ?? null,
          width: p.original?.width ?? null,
          height: p.original?.height ?? null,
        });
    }
    await sleep(1200);
  }
  return out;
}

/** Licence metadata for each file. */
async function licences(files) {
  const out = new Map();
  for (let i = 0; i < files.length; i += 40) {
    const q = await wiki({ action: "query", prop: "imageinfo", iiprop: "extmetadata", iiextmetadatafilter: "LicenseShortName|NonFree|Artist", titles: files.slice(i, i + 40).join("|") });
    for (const p of q.pages ?? []) {
      const m = p.imageinfo?.[0]?.extmetadata ?? {};
      const nonFree = m.NonFree?.value === "true" || m.NonFree?.value === true;
      out.set(p.title, nonFree ? "Non-free promotional artwork, used under fair use on English Wikipedia" : (m.LicenseShortName?.value ?? "Unknown"));
    }
    await sleep(1200);
  }
  return out;
}

// ---------- TMDB (optional, server-side key) ----------

const TMDB = process.env.TMDB_API_KEY;
async function tmdb(path, params = {}) {
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const bearer = TMDB.startsWith("eyJ");
  if (!bearer) url.searchParams.set("api_key", TMDB);
  const res = await fetch(url, { headers: bearer ? { Authorization: `Bearer ${TMDB}` } : {} });
  if (!res.ok) throw new Error(`TMDB responded ${res.status}`);
  return res.json();
}
async function tmdbArtwork(p) {
  const tv = p.type === "series" || p.type === "short" || (p.type === "animated" && !/\bmin$/.test(p.runtime));
  const title = p.title.replace(/ — Season \d+$/, "");
  const y = p.release?.slice(0, 4);
  const data = await tmdb(tv ? "search/tv" : "search/movie", { query: title, ...(y && !/Season/.test(p.title) ? { [tv ? "first_air_date_year" : "year"]: y } : {}) });
  // Only an exact title match with a matching year counts; anything looser is not used.
  const hit = (data.results ?? []).find((r) => (r.title ?? r.name ?? "").toLowerCase() === title.toLowerCase() && (!y || (r.release_date ?? r.first_air_date ?? "").startsWith(y)));
  if (!hit) return null;
  const img = (path, size) => (path ? `https://image.tmdb.org/t/p/${size}${path}` : null);
  return { id: hit.id, kind: tv ? "tv" : "movie", poster: img(hit.poster_path, "w500"), backdrop: img(hit.backdrop_path, "w1280") };
}

// ---------- Projects ----------

const pageOf = (p) => (p.id in PAGE_OVERRIDES ? PAGE_OVERRIDES[p.id] : p.wikipedia);
const pages = [...new Set(projects.map(pageOf).filter(Boolean))];
const leads = await leadImages(pages);
const stripParen = (s) => s.replace(/\s*\(.*\)$/, "");

// Which project "owns" an article: the one whose title is the article's title (seasons and
// spin-offs that point at a parent article do not).
const owners = new Map();
for (const p of projects) {
  const page = pageOf(p);
  if (!page) continue;
  const lead = leads.get(page);
  if (!lead || lead.missing) continue;
  const list = owners.get(lead.page) ?? [];
  list.push(p);
  owners.set(lead.page, list);
}
const ownerOf = (page) => {
  const list = owners.get(page) ?? [];
  if (list.length === 1) return list[0].id;
  const exact = list.find((p) => p.title.toLowerCase() === stripParen(page).toLowerCase());
  return exact?.id ?? null;
};

// Series articles on Wikipedia lead with a landscape title card; the official poster usually lives
// on the "season 1" article. Look those up for every project whose own article is not a poster.
const isPoster = (l) => l?.url && l.height / l.width >= 1.25;
const ownLead = (p) => {
  const page = pageOf(p);
  const lead = page ? leads.get(page) : null;
  return lead && !lead.missing && !lead.disambiguation && ownerOf(lead.page) === p.id ? lead : null;
};
const seasonPage = (p) => `${stripParen(ownLead(p).page)} season 1`;
const needSeason = projects.filter((p) => ownLead(p) && !isPoster(ownLead(p)) && /season|episode|shorts/i.test(p.runtime));
const seasonLeads = await leadImages(needSeason.map(seasonPage));

const records = {};
const candidates = [];
for (const p of projects) {
  const page = pageOf(p);
  const lead = page ? leads.get(page) : null;
  const base = { title: p.title };
  let reject = null;
  if (!page) reject = "no article for this project";
  else if (!lead || lead.missing) reject = "article not found";
  else if (lead.disambiguation) reject = "article is a disambiguation page";
  else if (ownerOf(lead.page) !== p.id) reject = `the article covers ${lead.page}, not this project specifically`;
  const season = !reject && needSeason.includes(p) ? seasonLeads.get(seasonPage(p)) : null;
  const seasonOk = season && !season.missing && !season.redirected && isPoster(season);
  if (!reject && !lead.url && !seasonOk) reject = "the article has no lead image";
  if (reject) {
    records[p.id] = { ...base, status: "missing", reason: missingReason(p, reject), page: page ?? null };
    continue;
  }
  // Best available official artwork: the poster; else the season 1 poster; else the title card,
  // which is shown whole (never cropped into a fake poster).
  const [use, kind, note] = isPoster(lead)
    ? [lead, "poster", undefined]
    : seasonOk
      ? [season, "season-poster", `Official season 1 poster (from ${season.page}); the series article shows a title card.`]
      : [lead, "title-card", "Official title card or logo; no poster is hosted for this project, so it is shown uncropped."];
  records[p.id] = {
    ...base,
    status: "unverified",
    kind,
    ...(note ? { note } : {}),
    source: "wikipedia",
    page: use.page,
    file: use.file,
    url: use.url,
    originalWidth: use.width,
    originalHeight: use.height,
  };
  candidates.push(use.file);
}

// Marvel.com's official vertical cards replace a missing image, a landscape title card, or a
// smaller poster.
for (const p of projects) {
  const o = official[p.id];
  const r = records[p.id];
  if (!o || (r.status !== "missing" && r.kind !== "title-card" && (r.originalHeight ?? 0) >= o.height)) continue;
  records[p.id] = {
    title: p.title,
    status: "unverified",
    kind: o.kind,
    note: o.note ?? "Official poster from Marvel.com, in higher resolution than the one on Wikipedia.",
    source: "marvel",
    page: o.page,
    file: null,
    url: o.url,
    originalWidth: o.width,
    originalHeight: o.height,
    license: "Official promotional artwork from Marvel.com, used for identification under fair use",
  };
}

// One file, one project.
const byFile = new Map();
for (const [id, r] of Object.entries(records)) if (r.file) byFile.set(r.file, [...(byFile.get(r.file) ?? []), id]);
for (const [file, ids] of byFile) if (ids.length > 1) for (const id of ids.slice(1)) records[id] = { title: records[id].title, status: "missing", reason: `Duplicate artwork (${file}) already belongs to ${ids[0]}.` };

const licence = await licences([...new Set(candidates)]);
for (const r of Object.values(records)) if (r.file) r.license = licence.get(r.file) ?? "Unknown";

if (TMDB) {
  for (const p of projects) {
    try {
      const t = await tmdbArtwork(p);
      if (!t) continue;
      const r = records[p.id];
      if (t.backdrop) r.backdrop = { url: t.backdrop, source: "tmdb", tmdb: `${t.kind}/${t.id}` };
      if (r.status === "missing" && t.poster && !NOT_RELEASED.includes(p.status))
        Object.assign(r, { status: "unverified", kind: "poster", source: "tmdb", url: t.poster, page: null, file: null, tmdb: `${t.kind}/${t.id}`, license: "TMDB (see themoviedb.org terms)", reason: undefined });
    } catch (e) {
      console.error(`TMDB lookup failed for ${p.id}: ${e.message}`);
    }
    await sleep(250);
  }
}

// Reviews apply to the exact file reviewed; anything else stays unverified.
for (const [id, r] of Object.entries(records)) {
  const rev = review.projects[id];
  if (!rev || r.status === "missing") continue;
  if (rev.url !== r.url) continue;
  if (rev.verdict === "verified") Object.assign(r, { status: "verified", verified: rev.checked, check: rev.check });
  else Object.assign(r, { title: r.title, status: "missing", reason: `Rejected on review: ${rev.note}`, rejected: r.url });
}

// Keep what the download step recorded for files that did not change.
for (const [id, r] of Object.entries(records)) {
  const old = previous.projects?.[id];
  if (old && old.url === r.url) for (const k of ["src", "thumb", "width", "height", "storedFrom"]) if (old[k] !== undefined) r[k] = old[k];
  if (old?.backdrop && r.backdrop && old.backdrop.url === r.backdrop.url) Object.assign(r.backdrop, { src: old.backdrop.src, width: old.backdrop.width, height: old.backdrop.height });
}

for (const p of projects) {
  const r = records[p.id];
  console.log(`${r.status.padEnd(10)} ${(r.kind ?? "").padEnd(13)} ${p.id.padEnd(38)} ${r.status === "missing" ? r.reason : `${r.file ?? r.url} (${r.originalWidth ?? "?"}×${r.originalHeight ?? "?"})`}`);
}

// ---------- Actors (character portraits) ----------

const clean = (a) => a.replace(/\s*\(.*\)$/, "");
const actorCandidates = (a) => [`${a} (actor)`, `${a} (actress)`, a];
const actors = [...new Set(characters.map((c) => clean(c.actors[0])))];
// Existing portraits are kept as they are; only actors without one are looked up.
const portraits = { ...(previous.portraits ?? {}) };
const todo = actors.filter((a) => !portraits[a]);
const actorLeads = todo.length ? await leadImages([...new Set(todo.flatMap(actorCandidates))]) : new Map();
for (const a of todo) {
  const hit = actorCandidates(a)
    .map((c) => actorLeads.get(c))
    .find((x) => x && !x.missing && !x.disambiguation && x.url && /act(or|ress)|comedian|performer/i.test(x.description));
  if (hit) portraits[a] = { url: hit.url, page: hit.page };
}

writeFileSync(
  new URL("../data/artwork.json", import.meta.url),
  JSON.stringify({ generated: new Date().toISOString().slice(0, 10), projects: records, portraits }, null, 1) + "\n",
);
const count = (s) => Object.values(records).filter((r) => r.status === s).length;
console.log(`\nprojects: ${count("verified")} verified, ${count("unverified")} unverified, ${count("missing")} missing; ${Object.keys(portraits).length}/${actors.length} portraits`);
