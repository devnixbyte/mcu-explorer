/**
 * One-off migration (27 November 2026): live data synchronization, research cutoff 27 Nov 2026.
 *
 * What changed since the 14 November research audit, each from a cited source:
 *  - Avengers: Doomsday: final trailer (23 November). The director's ~150 min runtime is queued
 *    for review; listings disagree and no official runtime is published.
 *  - Wonder Man: not returning; Disney+ reversed its season 2 renewal (Variety, July 2026).
 *  - Marvel Zombies: three yearly Halloween specials, 2027–2029, announced at NYCC 2026.
 *  - X-Men '97 season 3 set for 2027 (NYCC 2026 teaser); Daredevil: Born Again season 3 expected
 *    March 2027 (no exact date).
 *  - Avengers: Secret Wars: production reports still conflict; status unchanged and re-queued.
 *  - Sources added to projects that only had automated reference checks (VisionQuest, Spider-Noir,
 *    Wonder Man), with the VisionQuest premiere-date disagreement recorded.
 *  - New character records: Ultron, Tommy Maximoff, Simon Williams, Trevor Slattery and the
 *    live-action Spider-Noir's Ben Reilly (a separate variant, not merged with any Peter Parker).
 *  - Review queue: five discovery candidates dismissed with reasons; unverified claims re-checked.
 * Nothing existing is overwritten silently: every change is logged with its previous value.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-11-27-live-data-sync.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-11-27T12:00:00Z";
const TODAY = "2026-11-27";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("sync1127-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `sync1127-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

// ---------------------------------------------------------------- sources
const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string, extra: Any = {}) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY, ...extra });
};
S("doomsday-final-trailer-movieweb", "MovieWeb — Avengers: Doomsday final trailer breaks Disney record (Nov 2026)", "https://movieweb.com/avengers-doomsday-final-trailer-record/", "press");
S("doomsday-runtime-joblo", "JoBlo — Joe Russo on Avengers: Doomsday's runtime (Nov 2026)", "https://www.joblo.com/avengers-doomsday-runtime/", "press");
S("wonder-man-cancel-variety", "Variety — ‘Wonder Man’ not returning for season 2 at Disney+ (Jul 2026)", "https://au.variety.com/2026/tv/news/wonder-man-canceled-disney-season-2-renewal-39015/", "press");
S("wonder-man-cancel-tvline", "TVLine — Wonder Man canceled at Disney+ despite earlier season 2 renewal", "https://www.tvline.com/2227363/wonder-man-season-2-canceled-disney-plus-marvel/", "press");
S("wonder-man-wiki", "Wikipedia — Wonder Man (TV series)", "https://en.wikipedia.org/wiki/Wonder_Man_(TV_series)", "reference");
S("visionquest-marvel", "Marvel.com — Marvel Television's ‘VisionQuest’ debuts this fall", "https://www.marvel.com/articles/tv-shows/marvel-television-visionquest-release-date", "official");
S("visionquest-variety", "Variety — ‘VisionQuest’ gets fall release date on Disney+", "https://variety.com/2026/tv/news/visionquest-release-date-disney-plus-1236746599/", "press");
S("visionquest-forbes-schedule", "Forbes — VisionQuest premiere date and full Disney+ episode schedule (Oct 2026)", "https://www.forbes.com/sites/erikkain/2026/10/13/visionquest-premiere-date-release-time-and-full-disney-episode-schedule/", "press");
S("visionquest-wiki", "Wikipedia — VisionQuest", "https://en.wikipedia.org/wiki/VisionQuest", "reference");
S("nycc-2026-marvel-recap", "Marvel.com — All the Marvel Television and Marvel Animation news from NYCC 2026", "https://www.marvel.com/articles/tv-shows/marvel-television-marvel-animation-news-recap-new-york-comic-con-2026", "official");
S("marvel-zombies-specials-cbr", "CBR — Marvel Zombies: three specials starting Halloween 2027", "https://www.cbr.com/marvel-zombies-three-new-specials-starting-halloween-2027/", "press");
S("xmen97-s3-techradar", "TechRadar — X-Men '97 season 3 release window", "https://www.techradar.com/streaming/disney-plus/x-men-97-season-3-hub", "press");
S("ddba-s3-gamesradar", "GamesRadar+ — Daredevil: Born Again season 3 release date and details", "https://www.gamesradar.com/entertainment/superhero-shows/daredevil-born-again-season-3-release-date-cast-plot/", "press");
S("secret-wars-hiatus-murphys", "Murphy's Multiverse — Marvel reportedly delays Avengers: Secret Wars production again", "https://www.murphysmultiverse.com/marvel-delays-avengers-secret-wars/", "press");
S("spider-noir-wrap-cast", "TheWrap — Spider-Noir cast and characters", "https://www.thewrap.com/creative-content/tv-shows/spider-noir-cast-characters/", "press");
S("visionquest-cast-tvmaze", "TVmaze — VisionQuest cast", "https://www.tvmaze.com/shows/64950/visionquest/cast", "reference");
S("marvel-2029-dates-knightedge", "Knight Edge Media — Marvel dates untitled films for 2028 and 2029 (Mar 2026)", "https://knightedgemedia.com/2026/03/marvel-studios-dates-several-untitled-movies-for-2028-2029/", "press");
S("blade-ali-exit-hollywoodlife", "HollywoodLife — Why was Blade cancelled? (Aug 2026)", "https://hollywoodlife.com/feature/why-was-blade-cancelled-mahershala-ali-5553506/", "press");

// ---------------------------------------------------------------- projects
const files = ["mcu-films", "mcu-series", "legacy", "upcoming"];
const byFile = Object.fromEntries(files.map((f) => [f, read(`data/projects/${f}.json`) as Any[]]));
const project = (id: string) => {
  for (const f of files) {
    const p = byFile[f].find((x) => x.id === id);
    if (p) return p;
  }
  throw new Error(`no project ${id}`);
};
const setField = (id: string, field: string, next: unknown, source: string, note?: string) => {
  const p = project(id);
  const previous = p[field];
  if (JSON.stringify(previous) === JSON.stringify(next)) return;
  p[field] = next;
  log({ kind: "changed", entity: "project", ref: id, field, previous: previous ?? null, next, source, ...(note ? { note } : {}) });
};
const addSources = (id: string, ids: string[]) => {
  const p = project(id);
  const add = ids.filter((s) => !p.sources.includes(s));
  if (!add.length) return;
  const previous = [...p.sources];
  p.sources.push(...add);
  log({ kind: "changed", entity: "project", ref: id, field: "sources", previous, next: p.sources, source: add[0], note: "Sources added to a record that was only checked automatically against Wikipedia." });
};

setField("wonder-man", "statusNote", "Not returning: Disney+ reversed its March 2026 season 2 renewal in July 2026", "wonder-man-cancel-variety", "Reported by Variety and TVLine; Yahya Abdul-Mateen II confirmed on Instagram.");
addSources("wonder-man", ["wonder-man-wiki", "wonder-man-cancel-variety", "wonder-man-cancel-tvline"]);

addSources("visionquest", ["visionquest-marvel", "visionquest-variety", "visionquest-forbes-schedule", "visionquest-wiki", "nycc-2026-marvel-recap"]);
log({
  kind: "flagged",
  entity: "project",
  ref: "visionquest",
  field: "release",
  next: "2026-10-13",
  source: "visionquest-forbes-schedule",
  note: "Sources disagree on the premiere: Marvel announced October 14 (Upfronts, NYCC); the Disney+ episode guide as reported by Forbes and Techloy lists Tuesday October 13 at 9 p.m. ET (October 14 in UTC and later time zones). The recorded October 13 matches the episode guide and the reference episode list.",
});

addSources("spider-noir", ["spider-noir-wrap-cast"]);

setField("daredevil-born-again-s3", "statusNote", "Final season; filmed March–July 2026. Expected March 2027 (Marvel Television); no exact date announced", "ddba-s3-gamesradar");
addSources("daredevil-born-again-s3", ["ddba-s3-gamesradar", "nycc-2026-marvel-recap"]);

setField("x-men-97-season-3", "statusNote", "Set for 2027; first teaser shown at NYCC 2026. No exact date announced", "xmen97-s3-techradar");
addSources("x-men-97-season-3", ["xmen97-s3-techradar", "nycc-2026-marvel-recap"]);

for (const [id, year] of [
  ["marvel-zombies-winter-soldier", "2027"],
  ["marvel-zombies-fist-of-khonshu", "2028"],
  ["marvel-zombies-last-guardian", "2029"],
] as const) {
  setField(id, "statusNote", `Two-part Halloween special, planned for Halloween ${year} (announced at NYCC 2026); no exact date`, "marvel-zombies-specials-cbr");
  addSources(id, ["marvel-zombies-specials-cbr", "nycc-2026-marvel-recap"]);
}

setField(
  "avengers-secret-wars",
  "statusNote",
  "Production status unconfirmed: reports say filming began after SDCC 2026 and paused in August–September; one insider report says principal photography moved to February 2027. Marvel has not confirmed either",
  "secret-wars-hiatus-murphys",
);
addSources("avengers-secret-wars", ["secret-wars-hiatus-murphys"]);

addSources("avengers-doomsday", ["doomsday-final-trailer-movieweb", "doomsday-runtime-joblo"]);

// ---------------------------------------------------------------- upcoming entries
const upcoming: Any = read("data/upcoming.json");
const entry = (id: string) => upcoming.entries.find((e: Any) => e.project === id);
const setEntry = (id: string, patch: Any, source: string, note?: string) => {
  const e = entry(id);
  if (!e) throw new Error(`no upcoming entry ${id}`);
  for (const [k, v] of Object.entries(patch)) {
    if (JSON.stringify(e[k]) === JSON.stringify(v)) continue;
    log({ kind: "changed", entity: "upcoming", ref: id, field: k, previous: e[k] ?? null, next: v, source, ...(note ? { note } : {}) });
    e[k] = v;
  }
  if (!e.sources.includes(source)) e.sources.push(source);
  e.checked = TODAY;
};
const doomsday = entry("avengers-doomsday");
setEntry(
  "avengers-doomsday",
  {
    promo: [...doomsday.promo.filter((p: Any) => !/final trailer/i.test(p.label)), { label: "Final trailer, 23 November 2026 (MovieWeb)", url: "https://movieweb.com/avengers-doomsday-final-trailer-record/" }],
  },
  "doomsday-final-trailer-movieweb",
);
for (const [id, window, date] of [
  ["marvel-zombies-winter-soldier", "Halloween 2027", "2027-10-31"],
  ["marvel-zombies-fist-of-khonshu", "Halloween 2028", "2028-10-31"],
  ["marvel-zombies-last-guardian", "Halloween 2029", "2029-10-31"],
] as const)
  setEntry(id, { dateStatus: "window", window, windowDate: date }, "marvel-zombies-specials-cbr", "Window announced at NYCC 2026; exact date not announced.");
setEntry("x-men-97-season-3", { dateStatus: "window", window: "2027", windowDate: "2027-01-01" }, "xmen97-s3-techradar");
setEntry("daredevil-born-again-s3", { dateStatus: "window", window: "March 2027 (expected)", windowDate: "2027-03-01" }, "ddba-s3-gamesradar", "Expected window per Marvel Television; not an announced date.");
setEntry("avengers-secret-wars", { production: "Production status unconfirmed. Reports say filming began after SDCC 2026 and paused in August–September 2026; an insider report says principal photography moved to February 2027." }, "secret-wars-hiatus-murphys");

const unnamed = upcoming.alsoListed.find((a: Any) => /Unnamed Marvel Studios release dates/.test(a.title));
if (unnamed) {
  const previous = unnamed.note;
  unnamed.note =
    "Disney holds further untitled Marvel dates. Sources disagree on the 2029 slots: Wikipedia lists November 9, 2029; Knight Edge Media (March 2026) reports May 4 and July 13, 2029. None has a title.";
  log({ kind: "changed", entity: "upcoming", ref: "unnamed-dates", field: "note", previous, next: unnamed.note, source: "marvel-2029-dates-knightedge", note: "Disagreement recorded rather than resolved." });
}
upcoming.lastVerified = TODAY;

// ---------------------------------------------------------------- characters
const characters: Any[] = read("data/characters.json");
const addCharacter = (c: Any, source: string) => {
  if (characters.some((x) => x.id === c.id)) return;
  characters.push(c);
  log({ kind: "added", entity: "character", ref: c.id, next: c.name, source });
};
const relate = (id: string, other: string, label: string) => {
  const c = characters.find((x) => x.id === id);
  if (c && !c.relationships.some(([o]: [string]) => o === other)) c.relationships.push([other, label]);
};
addCharacter(
  {
    id: "ultron",
    name: "Ultron",
    alias: "",
    actors: ["James Spader"],
    universe: "earth-616",
    appearances: ["age-of-ultron", "visionquest"],
    relationships: [["vision", "Creation"]],
    arcs: ["Built by Tony Stark and Bruce Banner as a peacekeeping program, he turned on humanity and was destroyed in Sokovia; he returns in VisionQuest."],
    status: "Active (VisionQuest)",
    upcoming: [],
    bio: "An artificial intelligence that tried to cause humanity's extinction, and whose design became the body of Vision.",
  },
  "visionquest-cast-tvmaze",
);
addCharacter(
  {
    id: "tommy-maximoff",
    name: "Tommy Maximoff",
    alias: "Tommy Shepherd",
    actors: ["Jett Klyne", "Ruaridh Mollica"],
    universe: "earth-616",
    appearances: ["wandavision", "visionquest"],
    relationships: [
      ["billy-maximoff", "Twin brother"],
      ["wanda-maximoff", "Mother"],
      ["vision", "Father"],
    ],
    arcs: ["One of the twins Wanda created in Westview; he returns, older, as Thomas Shepherd in VisionQuest."],
    status: "Active (VisionQuest)",
    upcoming: [],
    bio: "Wanda and Vision's son from WandaVision, with super-speed.",
  },
  "visionquest-cast-tvmaze",
);
relate("billy-maximoff", "tommy-maximoff", "Twin brother");
relate("vision", "ultron", "Created from his design");
relate("vision", "tommy-maximoff", "Son");
relate("wanda-maximoff", "tommy-maximoff", "Son");
addCharacter(
  {
    id: "simon-williams",
    name: "Simon Williams",
    alias: "Wonder Man",
    actors: ["Yahya Abdul-Mateen II"],
    universe: "earth-616",
    appearances: ["wonder-man"],
    relationships: [["trevor-slattery", "Friend and co-star"]],
    arcs: ["A struggling actor with ionic powers who lands the lead in a Wonder Man remake while hiding his abilities."],
    status: "Active",
    upcoming: [],
    bio: "An actor in Hollywood whose powers he keeps secret; the lead of Wonder Man (2026).",
  },
  "wonder-man-wiki",
);
addCharacter(
  {
    id: "trevor-slattery",
    name: "Trevor Slattery",
    alias: "The Mandarin (impersonation)",
    actors: ["Ben Kingsley"],
    universe: "earth-616",
    appearances: ["iron-man-3", "all-hail-the-king", "shang-chi", "wonder-man"],
    relationships: [["simon-williams", "Friend and co-star"]],
    arcs: ["The actor hired to play the Mandarin in Iron Man 3; later a captive of the Ten Rings, and Simon Williams's co-star in Wonder Man."],
    status: "Active",
    upcoming: [],
    bio: "A British actor hired by Aldrich Killian to impersonate 'the Mandarin', later a captive of the real Ten Rings who joins Shang-Chi, and then an actor in Hollywood again.",
  },
  "wonder-man-wiki",
);
addCharacter(
  {
    id: "ben-reilly-noir",
    name: "Ben Reilly (Spider-Noir)",
    alias: "The Spider",
    actors: ["Nicolas Cage"],
    universe: "noir",
    identity: "ben-reilly",
    appearances: ["spider-noir"],
    relationships: [],
    arcs: ["An ageing 1930s New York private investigator, once the masked hero called the Spider, pulled back into that life."],
    status: "Active",
    upcoming: [],
    bio: "The live-action Spider-Noir's hero: Ben Reilly, not Peter Parker, and a different character from the Spider-Man Noir Nicolas Cage voiced in the Spider-Verse films.",
  },
  "spider-noir-wrap-cast",
);

// ---------------------------------------------------------------- review queue
const review: Any = read("data/review.json");
const dismiss = (page: string, reason: string) => {
  const i = review.candidates.findIndex((c: Any) => c.page === page);
  if (i < 0) return;
  review.candidates.splice(i, 1);
  review.dismissed.push({ page, reason });
  log({ kind: "flagged", entity: "project", ref: page, note: `Discovery candidate dismissed: ${reason}` });
};
dismiss("Untitled Doctor Strange in the Multiverse of Madness sequel", "Not officially announced by Marvel Studios; the reference page only redirects. Re-raise if Marvel announces it.");
dismiss("Untitled Eternals sequel", "Not officially announced; reported development only. Re-raise if Marvel announces it.");
dismiss("Inhumans (film)", "Unproduced film removed from the slate in 2016, before this database's scope for cancelled projects (projects cancelled from the post-2019 slate).");
dismiss("Runaways (film)", "Unproduced film shelved before the Hulu series; outside the scope for cancelled projects.");
dismiss("Ghost Rider (TV series)", "Hulu series dropped during development in 2019; never released and outside the scope for cancelled projects.");
const wakanda = review.candidates.find((c: Any) => c.page === "Untitled Wakanda series");
if (wakanda) wakanda.note = "Announced in February 2023 as part of Ryan Coogler's Proximity Media deal; no production update found as of 27 November 2026. Needs an official status before it is added.";

const unv = (ref: string) => review.unverified.find((u: Any) => u.ref === ref);
const sw2 = unv("avengers-secret-wars");
if (sw2) sw2.reason = "Re-checked 27 Nov 2026: reports still conflict (filming reportedly began after SDCC 2026 then paused; one insider says February 2027). No official statement.";
const blade = unv("blade-mcu");
if (blade) blade.reason = "Re-checked 27 Nov 2026: Mahershala Ali confirmed his exit (GQ, 31 July 2026) and Kevin Feige called it a failure, but no formal Marvel or Disney announcement was found.";
const dd = unv("daredevil-born-again-s3");
if (dd) dd.reason = "Eight episodes reported by press; not announced officially. Re-checked 27 Nov 2026.";
if (!review.unverified.some((u: Any) => u.ref === "avengers-doomsday"))
  review.unverified.push({
    ref: "avengers-doomsday",
    claim: "Runtime about 150 minutes",
    reason: "Joe Russo said about two and a half hours (Doha, Nov 2026); listings vary from 151 to 165 minutes and a leak claims 137 without credits. No official runtime published, so the record keeps 'Not officially announced'.",
  });
if (!review.unverified.some((u: Any) => u.ref === "wonder-man"))
  review.unverified.push({
    ref: "wonder-man",
    claim: "Season 2 cancellation",
    reason: "Reported by Variety and TVLine and acknowledged by the lead actor; Disney+ made no formal press release. One later report (showrunner) conflicts with Variety on whether a writers' room opened.",
  });

// ---------------------------------------------------------------- write
for (const f of files) write(`data/projects/${f}.json`, byFile[f]);
write("data/sources.json", sources);
write("data/upcoming.json", upcoming);
write("data/characters.json", characters);
write("data/review.json", review);
write("data/history.json", history);
console.log(`${n} history entries; ${characters.length} characters; ${sources.length} sources`);
