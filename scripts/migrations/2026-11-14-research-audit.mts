/**
 * One-off migration for the 14 November 2026 research audit.
 *
 *  - Moves projects to the ten-value lifecycle status and adds creative credits, Wikipedia
 *    references and sources.
 *  - Replaces the six canon categories with a continuity classification plus a confidence level.
 *  - Converts relationships to objects carrying a confidence and a supporting source.
 *  - Applies corrections found by the automated Wikipedia audit (data/sync/initial-wikipedia-audit.json)
 *    and by manual research, and adds newly identified projects.
 *  - Creates the season configuration that the episode sync fills in.
 *  - Records every change in data/history.json.
 *
 * Kept in the repository so the audit is reproducible; it refuses to run twice.
 * Run: pnpm exec tsx scripts/migrations/2026-11-14-research-audit.mts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
if (existsSync(`${root}data/seasons.json`)) {
  console.error("Migration already applied (data/seasons.json exists).");
  process.exit(1);
}

const AT = "2026-11-14T12:00:00Z";
const TODAY = "2026-11-14";
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const history: Any[] = [];
let seq = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) =>
  history.push({ id: `audit-${String(++seq).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

// ---------------------------------------------------------------- sources
const sources: Any[] = read("data/sources.json");
for (const s of sources) s.checked ??= "2026-11-13";
const S = (id: string, label: string, url: string, kind: string, extra: Any = {}) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY, ...extra });
};
const wiki = (page: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, "_"))}`;
S(
  "phase-six-wiki",
  "Wikipedia — Marvel Cinematic Universe: Phase Six",
  wiki("Marvel Cinematic Universe: Phase Six"),
  "reference",
);
S(
  "born-again-s3-wiki",
  "Wikipedia — Daredevil: Born Again season 3",
  wiki("Daredevil: Born Again season 3"),
  "reference",
);
S(
  "yfnsm-s2-wiki",
  "Wikipedia — Your Friendly Neighborhood Spider-Man season 2",
  wiki("Your Friendly Neighborhood Spider-Man season 2"),
  "reference",
);
S("marvel-zombies-wiki", "Wikipedia — Marvel Zombies (TV series)", wiki("Marvel Zombies (TV series)"), "reference");
S("x-men-97-wiki", "Wikipedia — X-Men '97", wiki("X-Men '97"), "reference");
S("spider-noir-wiki", "Wikipedia — Spider-Noir", wiki("Spider-Noir"), "reference");
S(
  "btsv-wiki",
  "Wikipedia — Spider-Man: Beyond the Spider-Verse",
  wiki("Spider-Man: Beyond the Spider-Verse"),
  "reference",
);
S("one-shots-wiki", "Wikipedia — Marvel One-Shots", wiki("Marvel One-Shots"), "reference");
S("legion-wiki", "Wikipedia — Legion (TV series)", wiki("Legion (TV series)"), "reference");
S("gifted-wiki", "Wikipedia — The Gifted (American TV series)", wiki("The Gifted (American TV series)"), "reference");
S("wonder-man-wiki", "Wikipedia — Wonder Man (TV series)", wiki("Wonder Man (TV series)"), "reference");
S(
  "xmen97-s34-gamesradar",
  "GamesRadar+ — X-Men '97 season 3 complete, season 4 in development",
  "https://www.gamesradar.com/entertainment/marvel-movies/marvel-tv-head-confirms-x-men-97-season-3-is-complete-and-season-4-is-officially-in-development-with-scripts-already-underway/",
  "press",
  { publisher: "GamesRadar+" },
);
S(
  "nycc-2026-looper",
  "Looper — Marvel's NYCC 2026 television and animation panel",
  "https://www.looper.com/2280153/marvel-television-animation-panel-nycc-2026-live-updates/",
  "press",
  { publisher: "Looper", published: "2026-10-08" },
);
S(
  "d23-2026-thedirect",
  "The Direct — Marvel Studios' D23 2026 live updates",
  "https://thedirect.com/article/marvel-studios-d23-disney-2026-live-updates-mcu-x-men-visionquest",
  "press",
  { publisher: "The Direct", published: "2026-08-15" },
);
S(
  "zodiac-newsbytes",
  "NewsBytes — Marvel's Zodiac unveiled for 2028",
  "https://www.newsbytesapp.com/news/entertainment/marvel-s-zodiac-unveiled-for-2028-release/story",
  "press",
  { publisher: "NewsBytes" },
);
S(
  "blade-gamesradar",
  "GamesRadar+ — Mahershala Ali on Marvel not going ahead with Blade",
  "https://www.gamesradar.com/entertainment/marvel-movies/mahershala-ali-blames-marvel-for-not-going-ahead-with-mcu-blade-reboot-if-they-wanted-to-do-the-movie-we-wouldve-done-the-movie/",
  "press",
  { publisher: "GamesRadar+" },
);
S(
  "wonder-man-cancel-gamesradar",
  "GamesRadar+ — Marvel cancels Wonder Man season 2",
  "https://www.gamesradar.com/entertainment/marvel-tv-shows/marvel-cancels-wonder-man-season-2-just-4-months-after-announcement/",
  "press",
  { publisher: "GamesRadar+" },
);
S(
  "visionquest-time-inverse",
  "Inverse — VisionQuest finale release date and time",
  "https://www.inverse.com/entertainment/visionquest-finale-release-date-time-trailer-plot",
  "press",
  { publisher: "Inverse" },
);
S(
  "encore-screencrush",
  "ScreenCrush — What is Avengers: Endgame Encore?",
  "https://screencrush.com/what-is-avengers-endgame-encore/",
  "press",
  { publisher: "ScreenCrush" },
);
S(
  "encore-gamesradar",
  "GamesRadar+ — Endgame Encore footage and its Doomsday connection",
  "https://www.gamesradar.com/entertainment/marvel-movies/the-new-avengers-endgame-encore-footage-has-leaked-revealing-how-the-marvel-re-release-connects-to-avengers-doomsday/",
  "press",
  { publisher: "GamesRadar+" },
);
S(
  "spider-noir-tvinsider",
  "TV Insider — Spider-Noir trailer, cast and premiere date",
  "https://www.tvinsider.com/1191579/spider-noir-cast-premiere-date-details/",
  "press",
  { publisher: "TV Insider" },
);
S(
  "btsv-thewrap",
  "TheWrap — Beyond the Spider-Verse gets June 2027 release date",
  "https://www.thewrap.com/spider-man-beyond-the-spider-verse-gets-june-2027-release-date",
  "press",
  { publisher: "TheWrap" },
);
S(
  "one-shots-syfy",
  "SYFY WIRE — All the MCU's One-Shots are now on Disney+",
  "https://www.syfy.com/syfy-wire/a-guide-to-marvels-one-shot-short-films",
  "press",
  { publisher: "SYFY WIRE" },
);
S(
  "secret-wars-gamesradar",
  "GamesRadar+ — The Russo brothers on when Secret Wars starts filming",
  "https://www.gamesradar.com/entertainment/marvel-movies/the-russo-brothers-are-starting-to-sweat-over-how-soon-avengers-secret-wars-starts-filming/",
  "press",
  { publisher: "GamesRadar+" },
);
S(
  "nova-pause-nerdist",
  "Nerdist — Marvel Television pauses Nova and two other series",
  "https://nerdist.com/article/marvel-television-pauses-nova-horror-inc-strange-academy-development/",
  "press",
  { publisher: "Nerdist", published: "2025-02-20" },
);
S(
  "born-again-final-tvguide",
  "TV Guide — Daredevil: Born Again season 3 release date, cast",
  "https://www.tvguide.com/news/daredevil-born-again-season-3-release-date-cast-trailer/",
  "press",
  { publisher: "TV Guide" },
);

// ---------------------------------------------------------------- universes & storylines
const universes: Any[] = read("data/universes.json");
const legacy = universes.find((u) => u.id === "legacy")!;
legacy.name = "Standalone continuities";
legacy.designation = "Separate continuities";
legacy.description =
  "Marvel adaptations that stand alone: earlier films from other studios and series such as Legion and The Gifted.";
universes.push(
  {
    id: "noir",
    name: "Spider-Noir world",
    designation: "1930s New York",
    color: "#f0abfc",
    kind: "legacy",
    description: "The setting of Sony's live-action Spider-Noir series, its own continuity.",
  },
  {
    id: "unassigned",
    name: "Not yet placed",
    designation: "Universe not established",
    color: "#cbd5e1",
    kind: "unassigned",
    description: "Announced projects whose universe has not been established on screen or by the studio.",
  },
);
const storylines: Any[] = read("data/storylines.json");
storylines.push(
  {
    id: "wandavision-trilogy",
    name: "WandaVision trilogy",
    description: "WandaVision, Agatha All Along and VisionQuest: the three-part story Marvel describes as a trilogy.",
    ordered: ["wandavision", "agatha-all-along", "visionquest"],
  },
  {
    id: "marvel-zombies-saga",
    name: "Marvel Zombies",
    description: "The zombie reality from What If...? and its yearly specials.",
    ordered: [
      "marvel-zombies",
      "marvel-zombies-winter-soldier",
      "marvel-zombies-fist-of-khonshu",
      "marvel-zombies-last-guardian",
    ],
  },
  {
    id: "x-men-97-seasons",
    name: "X-Men '97",
    description: "The revival of X-Men: The Animated Series, season by season.",
    ordered: ["x-men-animated-series", "x-men-97", "x-men-97-season-3", "x-men-97-season-4"],
  },
  {
    id: "one-shots",
    name: "Marvel One-Shots",
    description: "Short films released with the early MCU home-media releases.",
  },
);
log({
  kind: "added",
  entity: "project",
  ref: "universes",
  field: "universes",
  next: ["noir", "unassigned"],
  note: "Added a universe for projects not yet placed, and one for Spider-Noir.",
});

// ---------------------------------------------------------------- projects
const files = ["mcu-films", "mcu-series", "legacy", "upcoming"];
const byFile: Record<string, Any[]> = Object.fromEntries(files.map((f) => [f, read(`data/projects/${f}.json`)]));
const all = () => files.flatMap((f) => byFile[f]);
const P = (id: string) => all().find((p) => p.id === id)!;
const audit: Any[] = read("data/sync/initial-wikipedia-audit.json");
const auditById = new Map(audit.map((r) => [r.id, r]));

const WIKI_OVERRIDE: Record<string, string | null> = {
  "avengers-secret-wars": null,
  "x-men-mcu": null,
  "ghost-rider-2028": null,
  "black-panther-3": null,
  "armor-wars": null,
  "shang-chi-2": null,
  "daredevil-born-again-s3": "Daredevil: Born Again season 3",
  "yfnsm-season-2": "Your Friendly Neighborhood Spider-Man season 2",
  "marvel-zombies-winter-soldier": "Marvel Zombies (TV series)",
  "punisher-netflix": "The Punisher (TV series)",
};

for (const p of all()) {
  const before = p.status;
  p.wikipedia = p.id in WIKI_OVERRIDE ? WIKI_OVERRIDE[p.id] : (auditById.get(p.id)?.page ?? null);
  p.writers ??= [];
  p.showrunners ??= [];
  p.sources ??= [];
  p.dateHistory ??= [];
  p.added ??= "2026-11-13";
  // Released films and specials stay "released"; series get their status from their seasons
  // during the first sync. Unreleased projects get an explicit production stage below.
  if (before === "released") p.status = "released";
}

// Runtime corrections from the automated Wikipedia audit. The originals were unsourced.
for (const r of audit) {
  const p = P(r.id);
  if (!r.runtime || !p) continue;
  const ours = Number(String(p.runtime).match(/(\d+)\s*min/)?.[1]);
  if (!ours || ours === r.runtime || (p.type !== "movie" && p.type !== "special")) continue;
  log({
    kind: "changed",
    entity: "project",
    ref: p.id,
    field: "runtime",
    previous: p.runtime,
    next: `${r.runtime} min`,
    source: wiki(r.page),
    note: "Corrected to the runtime listed by the reference; the previous value was unsourced.",
  });
  p.runtime = `${r.runtime} min`;
}

const set = (id: string, patch: Any, note?: string, source?: string) => {
  const p = P(id);
  for (const [k, v] of Object.entries(patch)) {
    if (JSON.stringify(p[k]) === JSON.stringify(v)) continue;
    log({
      kind: k === "status" ? "status" : "changed",
      entity: "project",
      ref: id,
      field: k,
      previous: p[k] ?? null,
      next: v,
      source,
      note,
    });
    p[k] = v;
  }
};

// Unreleased projects: production stage, creatives, universe placement.
set(
  "avengers-doomsday",
  {
    status: "post-production",
    statusNote: "Filming ran April–September 2025",
    writers: ["Stephen McFeely", "Michael Waldron"],
    sources: ["doomsday-wiki", "doomsday-trailer"],
    dateHistory: [
      { date: "2025-05-02", source: "doomsday-wiki" },
      { date: "2026-05-01", source: "doomsday-wiki" },
    ],
  },
  "Production stage and earlier announced dates from the reference.",
  "doomsday-wiki",
);
set(
  "avengers-secret-wars",
  {
    status: "in-development",
    statusNote:
      "Pre-production; filming expected to begin in late 2026 at Pinewood Studios. Reports conflict on whether it has started.",
    writers: ["Michael Waldron", "Stephen McFeely", "Chris McKenna", "Erik Sommers"],
    sources: ["phase-six-wiki", "secret-wars-gamesradar"],
  },
  "Production stage set from the Phase Six reference; filming start unconfirmed.",
  "phase-six-wiki",
);
set(
  "daredevil-born-again-s3",
  {
    status: "post-production",
    statusNote: "Final season; filmed March–July 2026",
    sources: ["born-again-s3-wiki", "born-again-final-tvguide"],
    showrunners: ["Dario Scardapane"],
  },
  "Confirmed as the final season, in post-production.",
  "born-again-s3-wiki",
);
set(
  "yfnsm-season-2",
  { status: "in-production", sources: ["yfnsm-s2-wiki", "nycc-2026-looper"], showrunners: ["Jeff Trammell"] },
  undefined,
  "yfnsm-s2-wiki",
);
set(
  "marvel-zombies-winter-soldier",
  {
    status: "in-production",
    statusNote: "Two-part special",
    sources: ["marvel-zombies-wiki", "nycc-2026-looper"],
    directors: ["Bryan Andrews"],
  },
  "Production on the Marvel Zombies continuation had begun by April 2026.",
  "marvel-zombies-wiki",
);
set(
  "x-men-mcu",
  {
    status: "in-development",
    statusNote: "Pre-production",
    universe: "unassigned",
    writers: ["Michael Lesslie", "Joanna Calo", "Lee Sung Jin"],
    sources: ["films-wiki", "d23-2026-thedirect"],
  },
  "Universe not established: Kevin Feige has said the film follows the MCU's reset in Secret Wars.",
  "films-wiki",
);
set(
  "ghost-rider-2028",
  {
    status: "in-development",
    statusNote: "Filming expected to begin in 2027 in New York",
    universe: "unassigned",
    writers: ["Jonathan Tropper"],
    sources: ["films-wiki", "slate-2028"],
  },
  "Universe not established for the new Ghost Rider film.",
  "films-wiki",
);
set(
  "black-panther-3",
  {
    status: "in-development",
    writers: [],
    sources: ["bp3-marvel", "films-wiki"],
    cast: [["David Jonsson", "T'Challa II / Toussaint (adult)"]],
  },
  "Casting announced at SDCC 2026.",
  "films-wiki",
);
set(
  "armor-wars",
  {
    status: "in-development",
    statusNote: "Development slowed by February 2025",
    writers: ["Yassir Lester"],
    sources: ["films-wiki"],
  },
  undefined,
  "films-wiki",
);
set(
  "shang-chi-2",
  { status: "in-development", writers: ["Destin Daniel Cretton", "David Callaham"], sources: ["films-wiki"] },
  undefined,
  "films-wiki",
);
for (const p of all()) if (p.status === "upcoming") throw new Error(`unmapped unreleased project ${p.id}`);

// Creative credits for recent series where the season pages name the showrunner.
for (const [pid, names] of Object.entries({
  visionquest: ["Terry Matalas"],
  "wonder-man": ["Andrew Guest"],
  "daredevil-born-again": ["Dario Scardapane"],
  "agatha-all-along": ["Jac Schaeffer"],
  ironheart: [],
  "your-friendly-neighborhood-spider-man": ["Jeff Trammell"],
  "marvel-zombies": ["Bryan Andrews"],
  "eyes-of-wakanda": ["Todd Harris"],
}))
  if (names.length) set(pid, { showrunners: names }, undefined, wiki(P(pid).wikipedia ?? ""));

// ---------------------------------------------------------------- new projects
const base = {
  introduces: [],
  postCredits: [],
  plot: [],
  writers: [],
  showrunners: [],
  dateHistory: [],
  added: TODAY,
  imdb: undefined,
  rt: undefined,
};
const add = (file: string, p: Any, source: string) => {
  const proj: Any = { ...base, ...p };
  for (const k of Object.keys(proj)) if (proj[k] === undefined) delete proj[k];
  byFile[file].push(proj);
  log({
    kind: "added",
    entity: "project",
    ref: p.id,
    next: p.title,
    source,
    note: "Identified as missing during the research audit.",
  });
};
add(
  "mcu-films",
  {
    id: "endgame-encore",
    title: "Avengers: Endgame Encore",
    type: "movie",
    status: "released",
    release: "2026-09-25",
    phase: null,
    universe: "earth-616",
    setting: "2018–2023, with four new scenes",
    chrono: 2018.21,
    runtime: "About 185 min (cinema listing)",
    studio: "Marvel Studios",
    directors: ["Anthony Russo", "Joe Russo"],
    cast: [
      ["Robert Downey Jr.", "Tony Stark / Iron Man"],
      ["Chris Evans", "Steve Rogers / Captain America"],
      ["Mark Ruffalo", "Bruce Banner / Hulk"],
      ["Owen Wilson", "Mobius M. Mobius (new scenes)"],
    ],
    postCredits: ["IMAX and Infinity Vision screenings add an extended look at Avengers: Doomsday."],
    plot: [
      "Re-release of Avengers: Endgame with updated colour grading and four new scenes that connect to Avengers: Doomsday.",
    ],
    tier: "optional",
    storylines: ["infinity-saga", "multiverse-saga", "avengers"],
    synopsis: "A theatrical re-release of Avengers: Endgame with four added scenes that lead into Avengers: Doomsday.",
    wikipedia: null,
    sources: ["encore-screencrush", "encore-gamesradar", "doomsday-wiki"],
  },
  "encore-screencrush",
);
const oneShot = (
  id: string,
  title: string,
  release: string,
  phase: number,
  setting: string,
  chrono: number,
  directors: string[],
  writers: string[],
  cast: string[][],
  synopsis: string,
  page: string | null,
) =>
  add(
    "mcu-films",
    {
      id,
      title,
      type: "short",
      status: "released",
      release,
      phase,
      universe: "earth-616",
      setting,
      chrono,
      runtime: "Short film (under 15 min)",
      studio: "Marvel Studios",
      directors,
      writers,
      cast,
      tier: "optional",
      storylines: ["infinity-saga", "shield", "one-shots"],
      synopsis,
      wikipedia: page,
      sources: ["one-shots-wiki", "one-shots-syfy"],
    },
    "one-shots-wiki",
  );
oneShot(
  "the-consultant",
  "The Consultant",
  "2011-09-13",
  1,
  "After Iron Man 2 and The Incredible Hulk",
  2010.15,
  ["Leythum"],
  ["Eric Pearson"],
  [
    ["Clark Gregg", "Phil Coulson"],
    ["Maximiliano Hernández", "Jasper Sitwell"],
  ],
  "Coulson and Sitwell send Tony Stark to sabotage a request to release Emil Blonsky into the Avengers Initiative.",
  "Marvel One-Shots",
);
oneShot(
  "a-funny-thing-thors-hammer",
  "A Funny Thing Happened on the Way to Thor's Hammer",
  "2011-10-25",
  1,
  "Before Thor (2010)",
  2010.18,
  ["Leythum"],
  ["Eric Pearson"],
  [["Clark Gregg", "Phil Coulson"]],
  "On his way to New Mexico, Agent Coulson stops a robbery at a gas station.",
  "Marvel One-Shots",
);
oneShot(
  "item-47",
  "Item 47",
  "2012-09-25",
  1,
  "After The Avengers (2012)",
  2012.05,
  ["Louis D'Esposito"],
  ["Eric Pearson"],
  [
    ["Lizzy Caplan", "Claire Wise"],
    ["Jesse Bradford", "Bennie Pollack"],
    ["Maximiliano Hernández", "Jasper Sitwell"],
    ["Titus Welliver", "Felix Blake"],
  ],
  "A couple find a Chitauri weapon left behind after the Battle of New York and use it to rob banks.",
  "Item 47",
);
oneShot(
  "agent-carter-one-shot",
  "Agent Carter (One-Shot)",
  "2013-09-03",
  2,
  "1946",
  1946,
  ["Louis D'Esposito"],
  ["Eric Pearson"],
  [
    ["Hayley Atwell", "Peggy Carter"],
    ["Bradley Whitford", "John Flynn"],
    ["Dominic Cooper", "Howard Stark"],
  ],
  "A year after the war, Peggy Carter takes on a solo mission and is recruited to co-lead S.H.I.E.L.D.",
  "Agent Carter (film)",
);
oneShot(
  "all-hail-the-king",
  "All Hail the King",
  "2014-02-04",
  2,
  "After Iron Man 3",
  2013.1,
  ["Drew Pearce"],
  ["Drew Pearce"],
  [
    ["Ben Kingsley", "Trevor Slattery"],
    ["Scoot McNairy", "Jackson Norriss"],
    ["Sam Rockwell", "Justin Hammer"],
  ],
  "Trevor Slattery enjoys prison life until a documentary maker reveals that the real Mandarin is not pleased.",
  "All Hail the King",
);
add(
  "legacy",
  {
    id: "spider-noir",
    title: "Spider-Noir",
    type: "series",
    status: "released",
    release: "2026-05-25",
    phase: null,
    universe: "noir",
    setting: "1930s New York",
    chrono: null,
    runtime: "8 episodes",
    studio: "Sony Pictures Television (MGM+; Prime Video internationally)",
    directors: [],
    showrunners: ["Oren Uziel", "Steve Lightfoot"],
    cast: [
      ["Nicolas Cage", "Spider-Noir"],
      ["Lamorne Morris", "Robbie Robertson"],
      ["Brendan Gleeson", "Silvermane"],
    ],
    tier: "optional",
    storylines: ["spider-man"],
    synopsis:
      "A down-on-his-luck private investigator in 1930s New York is forced to confront his past as the city's only superhero.",
    wikipedia: "Spider-Noir",
    sources: ["spider-noir-wiki", "spider-noir-tvinsider"],
  },
  "spider-noir-wiki",
);
add(
  "legacy",
  {
    id: "legion",
    title: "Legion",
    type: "series",
    status: "released",
    release: "2017-02-08",
    phase: null,
    universe: "legacy",
    setting: "Not stated",
    chrono: null,
    runtime: "3 seasons · 27 episodes",
    studio: "FX Productions / Marvel Television",
    directors: [],
    showrunners: ["Noah Hawley"],
    cast: [
      ["Dan Stevens", "David Haller"],
      ["Rachel Keller", "Syd Barrett"],
      ["Aubrey Plaza", "Lenny Busker"],
    ],
    tier: "optional",
    storylines: ["mutants"],
    synopsis: "A man diagnosed with schizophrenia discovers he may be one of the most powerful mutants alive.",
    wikipedia: "Legion (TV series)",
    sources: ["legion-wiki"],
  },
  "legion-wiki",
);
add(
  "legacy",
  {
    id: "the-gifted",
    title: "The Gifted",
    type: "series",
    status: "released",
    release: "2017-10-02",
    phase: null,
    universe: "legacy",
    setting: "A world where the X-Men have disappeared",
    chrono: null,
    runtime: "2 seasons · 29 episodes",
    studio: "20th Century Fox Television / Marvel Television",
    directors: [],
    showrunners: ["Matt Nix"],
    cast: [
      ["Stephen Moyer", "Reed Strucker"],
      ["Amy Acker", "Caitlin Strucker"],
    ],
    tier: "optional",
    storylines: ["mutants"],
    synopsis: "A family goes on the run after discovering their children's mutant abilities.",
    wikipedia: "The Gifted (American TV series)",
    sources: ["gifted-wiki"],
  },
  "gifted-wiki",
);
const future = (p: Any, source: string) =>
  add(
    "upcoming",
    {
      phase: null,
      chrono: null,
      setting: "Not announced",
      runtime: "Not announced",
      cast: [],
      directors: [],
      tier: "optional",
      release: null,
      ...p,
    },
    source,
  );
future(
  {
    id: "beyond-the-spider-verse",
    title: "Spider-Man: Beyond the Spider-Verse",
    type: "animated",
    status: "upcoming",
    statusNote: "Moved from June 4 to June 25, then to June 18, 2027",
    release: "2027-06-18",
    universe: "spider-verse",
    setting: "Earth-1610 and beyond",
    studio: "Columbia Pictures / Sony Pictures Animation",
    directors: ["Bob Persichetti", "Justin K. Thompson"],
    writers: ["Phil Lord", "Christopher Miller", "David Callaham"],
    cast: [
      ["Shameik Moore", "Miles Morales (voice)"],
      ["Hailee Steinfeld", "Gwen Stacy (voice)"],
      ["Oscar Isaac", "Miguel O'Hara (voice)"],
    ],
    storylines: ["spider-man", "multiverse"],
    synopsis: "The conclusion of the Spider-Verse trilogy, following Across the Spider-Verse.",
    wikipedia: "Spider-Man: Beyond the Spider-Verse",
    sources: ["btsv-wiki", "btsv-thewrap"],
    dateHistory: [
      { date: "2027-06-04", source: "btsv-thewrap" },
      { date: "2027-06-25", source: "btsv-thewrap" },
    ],
  },
  "btsv-wiki",
);
future(
  {
    id: "x-men-97-season-3",
    title: "X-Men '97 — Season 3",
    type: "animated",
    status: "post-production",
    statusNote: "Announced as complete at SDCC 2026",
    universe: "x-men-animated",
    setting: "1997, animated-series continuity",
    studio: "Marvel Studios Animation",
    storylines: ["mutants"],
    synopsis: "The third season of X-Men '97.",
    wikipedia: null,
    sources: ["xmen97-s34-gamesradar", "x-men-97-wiki"],
  },
  "xmen97-s34-gamesradar",
);
future(
  {
    id: "x-men-97-season-4",
    title: "X-Men '97 — Season 4",
    type: "animated",
    status: "in-production",
    statusNote: "Scripts in progress as of SDCC 2026",
    universe: "x-men-animated",
    setting: "1997, animated-series continuity",
    studio: "Marvel Studios Animation",
    storylines: ["mutants"],
    synopsis: "The fourth season of X-Men '97.",
    wikipedia: null,
    sources: ["xmen97-s34-gamesradar"],
  },
  "xmen97-s34-gamesradar",
);
future(
  {
    id: "yfnsm-season-3",
    title: "Your Friendly Neighborhood Spider-Man — Season 3",
    type: "animated",
    status: "in-development",
    universe: "yfnsm",
    setting: "Alternate timeline",
    studio: "Marvel Studios Animation",
    showrunners: ["Jeff Trammell"],
    storylines: ["spider-man"],
    synopsis: "The third season of the animated alternate-timeline Spider-Man series.",
    wikipedia: null,
    sources: ["tv-wiki"],
  },
  "tv-wiki",
);
future(
  {
    id: "marvel-zombies-fist-of-khonshu",
    title: "Marvel Zombies: The Fist of Khonshu",
    type: "animated",
    status: "upcoming",
    statusNote: "Two-part special",
    universe: "what-if",
    setting: "Zombie-apocalypse universe",
    studio: "Marvel Studios Animation",
    directors: ["Bryan Andrews"],
    storylines: ["multiverse", "marvel-zombies-saga"],
    synopsis: "The second of three yearly Marvel Zombies specials.",
    wikipedia: "Marvel Zombies (TV series)",
    sources: ["marvel-zombies-wiki", "nycc-2026-looper"],
  },
  "marvel-zombies-wiki",
);
future(
  {
    id: "marvel-zombies-last-guardian",
    title: "Marvel Zombies: The Last Guardian",
    type: "animated",
    status: "upcoming",
    statusNote: "Two-part special",
    universe: "what-if",
    setting: "Zombie-apocalypse universe",
    studio: "Marvel Studios Animation",
    directors: ["Bryan Andrews"],
    storylines: ["multiverse", "marvel-zombies-saga"],
    synopsis: "The third of three yearly Marvel Zombies specials.",
    wikipedia: "Marvel Zombies (TV series)",
    sources: ["marvel-zombies-wiki", "nycc-2026-looper"],
  },
  "marvel-zombies-wiki",
);
future(
  {
    id: "zodiac",
    title: "Zodiac",
    type: "series",
    status: "in-development",
    statusNote: "Filming expected to begin in early 2027 in London",
    universe: "unassigned",
    studio: "Marvel Television",
    writers: ["Amit Cohen", "Ron Leshem"],
    storylines: [],
    synopsis: "A live-action spy thriller in which two spies chase targets with special abilities.",
    wikipedia: null,
    sources: ["tv-wiki", "zodiac-newsbytes", "nycc-2026-looper"],
  },
  "tv-wiki",
);
future(
  {
    id: "nova",
    title: "Nova (untitled film)",
    type: "movie",
    status: "in-development",
    statusNote: "Early development; reworked from a series that was paused in February 2025",
    universe: "unassigned",
    studio: "Marvel Studios",
    writers: ["Michael Waldron"],
    storylines: ["cosmic"],
    synopsis: "A Richard Rider / Nova film in early development.",
    wikipedia: null,
    sources: ["films-wiki", "nova-pause-nerdist"],
  },
  "films-wiki",
);
future(
  {
    id: "blade-mcu",
    title: "Blade (Marvel Studios)",
    type: "movie",
    status: "cancelled",
    statusNote:
      "Removed from Marvel's release calendar. In July 2026 Kevin Feige and Mahershala Ali said the Ali-led film will not go ahead; no formal studio announcement.",
    universe: "unassigned",
    studio: "Marvel Studios",
    storylines: ["supernatural"],
    synopsis: "The planned Marvel Studios Blade film starring Mahershala Ali, announced in 2019.",
    wikipedia: null,
    sources: ["blade-gamesradar"],
  },
  "blade-gamesradar",
);
// Season-2 note for X-Men '97 renewal and Wonder Man cancellation are recorded on seasons below.

// Remove alsoListed entries that became projects.
const upcomingFile = read("data/upcoming.json");
upcomingFile.alsoListed = upcomingFile.alsoListed.filter((a: Any) => !/Nova/.test(a.title));
upcomingFile.alsoListed.push(
  {
    title: "Your Friendly Neighborhood Spider-Man — Season 4",
    note: "Showrunner Jeff Trammell said in October 2026 that work had begun.",
    source: "tv-wiki",
  },
  {
    title: "X-Men '97 — Season 5",
    note: "Brad Winderbaum has said seasons 4 and 5 were being discussed; nothing announced.",
    source: "xmen97-s34-gamesradar",
  },
);

// ---------------------------------------------------------------- upcoming entries
const entries: Any[] = upcomingFile.entries;
const entry = (pid: string) => entries.find((e) => e.project === pid);
const E = (pid: string, patch: Any) => {
  const e = entry(pid);
  if (e) Object.assign(e, patch, { checked: TODAY });
  else entries.push({ project: pid, promo: [], confirmedCast: [], reported: [], rumors: [], checked: TODAY, ...patch });
};
E("avengers-doomsday", {
  production: "Post-production. Filming ran from April to September 2025 at Pinewood Studios.",
  confirmedCast: [
    ...entry("avengers-doomsday")!.confirmedCast,
    ["Alan Cumming", "Kurt Wagner / Nightcrawler"],
    ["Rebecca Romijn", "Raven Darkhölme / Mystique"],
    ["Hannah John-Kamen", "Ava Starr / Ghost"],
    ["Tenoch Huerta Mejía", "Namor"],
    ["Mabel Cadena", "Namora"],
    ["Alex Livinalli", "Attuma"],
  ],
  reported: [
    "Mark Ruffalo, Owen Wilson, Ke Huy Quan, Eugene Cordero, James Dryden, Tara Strong and Elizabeth Olsen are described as expected to return; the directors have not confirmed Ruffalo.",
    "Ryan Reynolds and Hugh Jackman made promotional appearances and received 'Additional Literary Material' credits, which some read as confirmation. Not officially confirmed.",
    "Trade reports put the runtime at about 165 minutes; Marvel has not announced one.",
  ],
  rumors: ["Appearances by Benedict Cumberbatch and Tom Holland have been speculated about but are not confirmed."],
  sources: ["doomsday-wiki", "doomsday-disney", "doomsday-trailer", "d23-2026-thedirect"],
});
log({
  kind: "changed",
  entity: "upcoming",
  ref: "avengers-doomsday",
  field: "confirmedCast",
  next: "Added Alan Cumming, Rebecca Romijn, Hannah John-Kamen, Tenoch Huerta Mejía, Mabel Cadena, Alex Livinalli",
  source: "doomsday-wiki",
  note: "Listed in the film's main cast section.",
});
E("avengers-secret-wars", {
  production:
    "Pre-production. Filming was expected to begin in late 2026 at Pinewood Studios and last about six months.",
  reported: ["Insider reports from September–October 2026 conflict on whether filming has begun or slipped to 2027."],
  rumors: ["No cast has been confirmed. Any cast list for this film is speculation."],
  sources: ["phase-six-wiki", "secret-wars-gamesradar", "films-wiki"],
});
E("daredevil-born-again-s3", {
  dateStatus: "window",
  window: "2027",
  windowDate: "2027-01-01",
  production: "Post-production. The third and final season was filmed March–July 2026.",
  confirmedCast: [
    ["Charlie Cox", "Matt Murdock / Daredevil"],
    ["Vincent D'Onofrio", "Wilson Fisk / Kingpin"],
    ["Deborah Ann Woll", "Karen Page"],
    ["Krysten Ritter", "Jessica Jones"],
    ["Mike Colter", "Luke Cage"],
    ["Finn Jones", "Danny Rand / Iron Fist"],
    ["Élodie Yung", "Elektra Natchios"],
  ],
  reported: [
    "March 2027 is widely expected, inferred from season 2's schedule; no date has been announced.",
    "Showrunner Dario Scardapane's contract was not renewed in September 2026, during post-production.",
  ],
  rumors: [],
  sources: ["born-again-s3-wiki", "born-again-final-tvguide"],
});
log({
  kind: "changed",
  entity: "upcoming",
  ref: "daredevil-born-again-s3",
  field: "window",
  previous: "March 2027",
  next: "2027",
  source: "born-again-s3-wiki",
  note: "March 2027 was an inference, not an announcement.",
});
E("yfnsm-season-2", {
  production: "In production.",
  confirmedCast: [
    ["Hudson Thames", "Peter Parker / Spider-Man (voice)"],
    ["Colman Domingo", "Norman Osborn (voice)"],
    ["Charlie Cox", "Matt Murdock / Daredevil (voice)"],
  ],
  reported: [],
  sources: ["yfnsm-s2-wiki", "nycc-2026-looper"],
});
E("marvel-zombies-winter-soldier", {
  production: "In production as a two-part special.",
  reported: [],
  sources: ["marvel-zombies-wiki", "nycc-2026-looper"],
});
E("x-men-mcu", {
  production: "Pre-production. Writers Michael Lesslie, then Joanna Calo and Lee Sung Jin.",
  confirmedCast: [
    ["Sadie Sink", "Jean Grey"],
    ["Kit Connor", "Scott Summers / Cyclops"],
    ["Christopher Abbott", "Charles Xavier / Professor X"],
    ["Maya Boyd", "Storm"],
    ["Samara Weaving", "Emma Frost"],
    ["Inde Navarrette", "Rogue"],
    ["Adam Driver", "Mister Sinister"],
  ],
  reported: ["Kevin Feige has said the film features a recast X-Men following the MCU's reset in Secret Wars."],
  sources: ["films-wiki", "d23-2026-thedirect", "slate-2028"],
});
E("ghost-rider-2028", {
  production: "In development. Filming is expected to begin in 2027 in New York.",
  confirmedCast: [["Ryan Gosling", "Ghost Rider"]],
  reported: ["Gosling was reported to be playing the Johnny Blaze version of the character."],
  rumors: [],
  sources: ["films-wiki", "slate-2028"],
});
E("black-panther-3", {
  production: "In development; Ryan Coogler confirmed it as his next film in November 2025.",
  confirmedCast: [["David Jonsson", "T'Challa II / Toussaint (adult)"]],
  reported: ["Sources differ on whether the title is 'Black Panther 3' or 'Black Panther III'."],
  sources: ["bp3-marvel", "films-wiki", "slate-2028"],
});
E("armor-wars", {
  production: "In development; producer Nate Moore said in February 2025 that work had slowed.",
  sources: ["films-wiki"],
});
E("shang-chi-2", {
  production: "In development; Destin Daniel Cretton said in June 2026 it was still being developed.",
  sources: ["films-wiki"],
});
E("beyond-the-spider-verse", {
  dateStatus: "confirmed",
  production: "Dated by Sony; production stage not verified.",
  confirmedCast: [
    ["Shameik Moore", "Miles Morales (voice)"],
    ["Hailee Steinfeld", "Gwen Stacy (voice)"],
    ["Oscar Isaac", "Miguel O'Hara (voice)"],
  ],
  reported: ["The date moved from June 4 to June 25, then to June 18, 2027, per trade reports."],
  sources: ["btsv-wiki", "btsv-thewrap"],
});
E("x-men-97-season-3", {
  dateStatus: "window",
  window: "2027",
  windowDate: "2027-01-01",
  production: "Complete, per Brad Winderbaum at SDCC 2026.",
  reported: ["One trade summary gave a January 2027 date; no exact date has been announced."],
  sources: ["xmen97-s34-gamesradar", "x-men-97-wiki", "nycc-2026-looper"],
});
E("x-men-97-season-4", {
  dateStatus: "window",
  window: "2028",
  windowDate: "2028-01-01",
  production: "In production; scripts being written.",
  sources: ["xmen97-s34-gamesradar"],
});
E("yfnsm-season-3", {
  dateStatus: "undated",
  production: "In development, with Jeff Trammell returning; the studio plans yearly seasons.",
  sources: ["tv-wiki"],
});
E("marvel-zombies-fist-of-khonshu", {
  dateStatus: "window",
  window: "October 2028",
  windowDate: "2028-10-01",
  production: "Announced at New York Comic Con 2026.",
  sources: ["marvel-zombies-wiki", "nycc-2026-looper"],
});
E("marvel-zombies-last-guardian", {
  dateStatus: "window",
  window: "October 2029",
  windowDate: "2029-10-01",
  production: "Announced at New York Comic Con 2026.",
  sources: ["marvel-zombies-wiki", "nycc-2026-looper"],
});
E("zodiac", {
  dateStatus: "window",
  window: "2028",
  windowDate: "2028-01-01",
  production: "In development; greenlit September 2026 and announced at New York Comic Con 2026.",
  reported: [
    "Coverage suggests links to S.H.I.E.L.D. and the comics' Zodiac cartel, based on logo clues. Speculation.",
  ],
  sources: ["tv-wiki", "zodiac-newsbytes", "nycc-2026-looper"],
});
E("nova", {
  dateStatus: "undated",
  production: "Early development; Michael Waldron was revealed in July 2026 to be writing.",
  reported: [],
  sources: ["films-wiki", "nova-pause-nerdist"],
});
E("blade-mcu", {
  dateStatus: "undated",
  production:
    "Cancelled in practice: removed from the calendar, with the producer and star saying in July 2026 it will not go ahead.",
  reported: ["A January 2026 report said Marvel might use the character in a team-up film instead. Unconfirmed."],
  sources: ["blade-gamesradar"],
});
upcomingFile.lastVerified = TODAY;

// ---------------------------------------------------------------- canon: continuity + confidence
const oldCanon = read("data/canon.json");
const oldStatus = new Map<string, string>();
for (const c of oldCanon.classifications) for (const pid of c.projects) oldStatus.set(pid, c.status);
type C = { continuity: string; confidence: string; basis: string; source: string; explanation: string };
const groups = new Map<string, C & { projects: string[] }>();
const classify = (pid: string, c: C) => {
  const key = JSON.stringify(c);
  const g = groups.get(key) ?? { ...c, projects: [] };
  g.projects.push(pid);
  groups.set(key, g);
};
const sacred: C = {
  continuity: "mcu-sacred-timeline",
  confidence: "officially-confirmed",
  basis: "official",
  source: "timeline-book",
  explanation:
    "A Marvel Studios production set on the Sacred Timeline (Earth-616), placed there by Marvel's official timeline book or the Disney+ timeline order.",
};
for (const p of all()) {
  const u = p.universe;
  const old = oldStatus.get(p.id);
  const id = p.id;
  if (
    ["the-consultant", "a-funny-thing-thors-hammer", "item-47", "agent-carter-one-shot", "all-hail-the-king"].includes(
      id,
    )
  )
    classify(id, {
      continuity: "mcu-sacred-timeline",
      confidence: "strongly-supported",
      basis: "official",
      source: "one-shots-syfy",
      explanation:
        "Marvel Studios short films set in the MCU and reportedly added to Disney+'s MCU timeline order. We could not confirm their placement in Marvel's official timeline book.",
    });
  else if (id === "endgame-encore")
    classify(id, {
      continuity: "mcu-sacred-timeline",
      confidence: "officially-confirmed",
      basis: "official",
      source: "encore-screencrush",
      explanation: "A Marvel Studios re-release of Avengers: Endgame whose new scenes lead into Avengers: Doomsday.",
    });
  else if (
    ["daredevil-netflix", "jessica-jones", "luke-cage", "iron-fist", "the-defenders", "punisher-netflix"].includes(id)
  )
    classify(id, {
      continuity: "mcu-sacred-timeline",
      confidence: "officially-confirmed",
      basis: "official",
      source: "disney-timeline",
      explanation:
        "Originally made for Netflix. Disney+ added the Defenders Saga to its MCU timeline in January 2024, Marvel's Brad Winderbaum said in March 2024 that the shows are on the Sacred Timeline, and Daredevil: Born Again continues them.",
    });
  else if (id === "deadpool-and-wolverine")
    classify(id, {
      continuity: "mcu-multiverse",
      confidence: "officially-confirmed",
      basis: "on-screen",
      source: "on-screen",
      explanation:
        "A Marvel Studios Phase 5 film set mostly on Earth-10005 and in the Void; the TVA and a visit to Earth-616 tie it into the MCU multiverse.",
    });
  else if (id === "fantastic-four-first-steps")
    classify(id, {
      continuity: "fantastic-four",
      confidence: "officially-connected",
      basis: "on-screen",
      source: "on-screen",
      explanation:
        "Marvel Studios film set on Earth-828, a separate universe; Thunderbolts* and Avengers: Doomsday bring its heroes into the main continuity.",
    });
  else if (
    [
      "what-if",
      "marvel-zombies",
      "marvel-zombies-winter-soldier",
      "marvel-zombies-fist-of-khonshu",
      "marvel-zombies-last-guardian",
    ].includes(id)
  )
    classify(id, {
      continuity: "mcu-alternate-timeline",
      confidence: "officially-confirmed",
      basis: "official",
      source: "marvel-tv",
      explanation: "Marvel Studios animation set in alternate realities that branch from MCU events.",
    });
  else if (["your-friendly-neighborhood-spider-man", "yfnsm-season-2", "yfnsm-season-3"].includes(id))
    classify(id, {
      continuity: "mcu-alternate-timeline",
      confidence: "officially-confirmed",
      basis: "official",
      source: "yfnsm-s2-wiki",
      explanation:
        "Marvel Studios Animation describes the series as set in an alternate timeline from the main MCU films and series.",
    });
  else if (["x-men-mcu", "ghost-rider-2028", "zodiac", "nova", "blade-mcu"].includes(id))
    classify(id, {
      continuity: "canon-unclear",
      confidence: "unconfirmed",
      basis: "interpretation",
      source: "editorial",
      explanation:
        "Announced by Marvel Studios, but which universe it is set in has not been established. Not assumed to be MCU canon.",
    });
  else if (["black-panther-3", "shang-chi-2", "armor-wars"].includes(id))
    classify(id, {
      continuity: "mcu-sacred-timeline",
      confidence: "strongly-supported",
      basis: "interpretation",
      source: "films-wiki",
      explanation:
        "A direct continuation of Sacred Timeline characters and stories; expected to be set there, though the studio has not said so explicitly.",
    });
  else if (u === "earth-616" || u === "tva" || old === "mcu-canon") classify(id, sacred);
  else if (u === "earth-10005")
    classify(
      id,
      id === "new-mutants"
        ? {
            continuity: "fox-x-men",
            confidence: "strongly-supported",
            basis: "interpretation",
            source: "legacy-wiki",
            explanation:
              "A loosely connected spin-off of 20th Century Fox's X-Men films; never shown on screen in contact with the MCU.",
          }
        : {
            continuity: "fox-x-men",
            confidence: "officially-connected",
            basis: "on-screen",
            source: "on-screen",
            explanation:
              "20th Century Fox's X-Men continuity (Earth-10005), linked to the MCU on screen by Deadpool & Wolverine and through the cast of Avengers: Doomsday.",
          },
    );
  else if (u === "raimi" || u === "webb")
    classify(id, {
      continuity: u,
      confidence: "officially-connected",
      basis: "on-screen",
      source: "on-screen",
      explanation: "A Sony continuity whose Spider-Man and villains crossed into the MCU in Spider-Man: No Way Home.",
    });
  else if (u === "ssu")
    classify(
      id,
      ["venom", "venom-let-there-be-carnage", "venom-the-last-dance", "morbius"].includes(id)
        ? {
            continuity: "sony-spider-man-universe",
            confidence: "officially-connected",
            basis: "on-screen",
            source: "on-screen",
            explanation:
              "Sony's Spider-Man Universe, linked to the MCU on screen through brief crossovers (Eddie Brock, Adrian Toomes).",
          }
        : {
            continuity: "sony-spider-man-universe",
            confidence: "unconfirmed",
            basis: "interpretation",
            source: "sony",
            explanation: "Part of Sony's Spider-Man Universe slate with no on-screen link to the MCU.",
          },
    );
  else if (u === "spider-verse")
    classify(id, {
      continuity: "spider-verse",
      confidence: "unconfirmed",
      basis: "interpretation",
      source: "sony",
      explanation:
        "Sony Pictures Animation's own multiverse. It nods to MCU events but neither studio places it in MCU continuity.",
    });
  else if (u === "marvel-tv")
    classify(id, {
      continuity: "marvel-tv-legacy",
      confidence: "unconfirmed",
      basis: "interpretation",
      source: "timeline-book",
      explanation:
        "Made by Marvel Television as an MCU tie-in, but left out of Marvel Studios' official timeline book and the Disney+ timeline. Its canon status has not been established.",
    });
  else if (u === "x-men-animated")
    classify(id, {
      continuity: "other-marvel",
      confidence: "unconfirmed",
      basis: "official",
      source: "marvel-tv",
      explanation: "The continuity of X-Men: The Animated Series and its revival; not connected to the MCU.",
    });
  else if (
    [
      "blade",
      "blade-ii",
      "blade-trinity",
      "daredevil-2003",
      "elektra",
      "fantastic-four-2005",
      "rise-of-the-silver-surfer",
    ].includes(id)
  )
    classify(id, {
      continuity: "other-marvel",
      confidence: "officially-connected",
      basis: "on-screen",
      source: "on-screen",
      explanation:
        "An earlier adaptation in its own continuity. A version of its lead character appears in the Void in Deadpool & Wolverine, which acknowledges the film without making its story part of the MCU.",
    });
  else
    classify(id, {
      continuity: "other-marvel",
      confidence: "unconfirmed",
      basis: "interpretation",
      source: "legacy-wiki",
      explanation: "A Marvel adaptation in its own continuity with no established link to the MCU.",
    });
  // Log only real changes in meaning, not the vocabulary change itself.
}
for (const g of groups.values())
  for (const pid of g.projects) {
    const old = oldStatus.get(pid);
    log({
      kind: "changed",
      entity: "canon",
      ref: pid,
      field: "classification",
      previous: old ?? null,
      next: `${g.continuity} · ${g.confidence}`,
      source: g.source === "on-screen" || g.source === "editorial" ? undefined : g.source,
      note: old ? "Moved to the continuity + confidence model." : "Classified on addition.",
    });
  }
const canon = { lastVerified: TODAY, classifications: [...groups.values()] };

// ---------------------------------------------------------------- relationships
const oldConn = read("data/connections.json").connections as [string, string, string, string, string?][];
const SEQUEL = /^(Direct sequel|Next season|Announced sequel|Sequel|Direct revival)\.?$/i;
const UNCONF = /Often read as|expected to matter|debuted after/i;
const connections: Any[] = oldConn.map(([from, to, type, note, certainty]) => {
  let t = type;
  if (SEQUEL.test(note)) t = "sequel";
  if (from === "civil-war" && to === "your-friendly-neighborhood-spider-man") {
    t = "alternate-timeline";
    note =
      "The series branches from this moment: an alternate timeline in which Norman Osborn, not Tony Stark, mentors Peter Parker.";
  }
  // Interpretations stay "strongly supported" unless the note itself says the reading is doubtful.
  const confidence =
    certainty === "theory"
      ? "fan-theory"
      : certainty === "interpretation"
        ? UNCONF.test(note)
          ? "unconfirmed"
          : "strongly-supported"
        : "officially-confirmed";
  const source = /announced cast/i.test(note)
    ? "doomsday-wiki"
    : /Announced sequel/i.test(note)
      ? "films-wiki"
      : /X-Men film's announced cast/.test(note)
        ? "d23-2026-thedirect"
        : certainty && certainty !== "confirmed"
          ? "editorial"
          : t === "alternate-timeline"
            ? "yfnsm-s2-wiki"
            : "on-screen";
  return { from, to, type: t, note, confidence, source };
});
const link = (from: string, to: string, type: string, note: string, confidence: string, source: string) => {
  connections.push({ from, to, type, note, confidence, source });
  log({
    kind: "added",
    entity: "connection",
    ref: `${from}>${to}`,
    field: type,
    next: note,
    source: source === "on-screen" ? undefined : source,
  });
};
link(
  "endgame",
  "endgame-encore",
  "continues",
  "Re-release of Endgame with updated colour grading and four new scenes.",
  "officially-confirmed",
  "encore-screencrush",
);
link(
  "endgame-encore",
  "avengers-doomsday",
  "sets-up",
  "Its four new scenes connect directly to Avengers: Doomsday.",
  "officially-confirmed",
  "encore-gamesradar",
);
link(
  "incredible-hulk",
  "the-consultant",
  "references",
  "Shows how Tony Stark came to visit General Ross in the film's closing scene.",
  "officially-confirmed",
  "on-screen",
);
link(
  "iron-man-2",
  "the-consultant",
  "continues",
  "Set after Iron Man 2, as S.H.I.E.L.D. builds the Avengers Initiative.",
  "officially-confirmed",
  "on-screen",
);
link(
  "a-funny-thing-thors-hammer",
  "thor",
  "continues",
  "Coulson on his way to the crater in New Mexico.",
  "officially-confirmed",
  "on-screen",
);
link(
  "the-avengers",
  "item-47",
  "continues",
  "A Chitauri weapon left behind after the Battle of New York.",
  "officially-confirmed",
  "on-screen",
);
link(
  "captain-america-first-avenger",
  "agent-carter-one-shot",
  "continues",
  "Peggy Carter a year after the war.",
  "officially-confirmed",
  "on-screen",
);
link(
  "agent-carter-one-shot",
  "agent-carter",
  "sets-up",
  "The ABC series grew out of this short.",
  "officially-connected",
  "one-shots-wiki",
);
link(
  "iron-man-3",
  "all-hail-the-king",
  "continues",
  "Trevor Slattery in prison after the events of Iron Man 3.",
  "officially-confirmed",
  "on-screen",
);
link(
  "all-hail-the-king",
  "shang-chi",
  "sets-up",
  "Reveals that a real Mandarin exists and is not pleased.",
  "officially-confirmed",
  "on-screen",
);
link(
  "across-the-spider-verse",
  "beyond-the-spider-verse",
  "sequel",
  "The concluding film of the Spider-Verse trilogy.",
  "officially-confirmed",
  "btsv-wiki",
);
link("x-men-97", "x-men-97-season-3", "sequel", "Next season.", "officially-confirmed", "xmen97-s34-gamesradar");
link(
  "x-men-97-season-3",
  "x-men-97-season-4",
  "sequel",
  "Next season.",
  "officially-confirmed",
  "xmen97-s34-gamesradar",
);
link("yfnsm-season-2", "yfnsm-season-3", "sequel", "Next season.", "officially-confirmed", "tv-wiki");
link(
  "marvel-zombies-winter-soldier",
  "marvel-zombies-fist-of-khonshu",
  "sequel",
  "The next of three yearly Marvel Zombies specials.",
  "officially-confirmed",
  "marvel-zombies-wiki",
);
link(
  "marvel-zombies-fist-of-khonshu",
  "marvel-zombies-last-guardian",
  "sequel",
  "The last of three yearly Marvel Zombies specials.",
  "officially-confirmed",
  "marvel-zombies-wiki",
);
link(
  "into-the-spider-verse",
  "spider-noir",
  "thematic",
  "Nicolas Cage voiced Spider-Man Noir in Into the Spider-Verse; Sony has not said the live-action series is connected.",
  "unconfirmed",
  "spider-noir-wiki",
);
link(
  "x-men",
  "legion",
  "thematic",
  "A Fox-produced X-Men series in its own continuity.",
  "strongly-supported",
  "legion-wiki",
);
link(
  "x-men",
  "the-gifted",
  "thematic",
  "A Fox-produced X-Men series in its own continuity.",
  "strongly-supported",
  "gifted-wiki",
);
link(
  "blade",
  "blade-mcu",
  "thematic",
  "A Marvel Studios take on the character, announced in 2019 and since abandoned.",
  "strongly-supported",
  "blade-gamesradar",
);
link(
  "guardians-of-the-galaxy",
  "nova",
  "references",
  "The Nova Corps were introduced in Guardians of the Galaxy.",
  "strongly-supported",
  "films-wiki",
);
link(
  "daredevil-born-again",
  "daredevil-born-again-s3",
  "sequel",
  "The third and final season.",
  "officially-confirmed",
  "born-again-s3-wiki",
);
// That last link replaces the existing "Next season." continuation.
const dupe = connections.findIndex(
  (c) => c.from === "daredevil-born-again" && c.to === "daredevil-born-again-s3" && c.note === "Next season.",
);
if (dupe > -1) connections.splice(dupe, 1);

// ---------------------------------------------------------------- characters
const characters: Any[] = read("data/characters.json");
const ch = (cid: string) => characters.find((c) => c.id === cid)!;
for (const [cid, pid] of [
  ["jessica-jones", "daredevil-born-again-s3"],
  ["luke-cage", "daredevil-born-again-s3"],
  ["wilson-fisk", "daredevil-born-again-s3"],
] as const)
  if (!ch(cid).upcoming.some(([u]: string[]) => u === pid)) {
    ch(cid).upcoming.push([pid, "confirmed"]);
    log({ kind: "changed", entity: "character", ref: cid, field: "upcoming", next: pid, source: "born-again-s3-wiki" });
  }
ch("phil-coulson").appearances.push("the-consultant", "a-funny-thing-thors-hammer");
ch("peggy-carter").appearances.push("agent-carter-one-shot");
ch("tony-stark").appearances.push("endgame-encore");
log({
  kind: "changed",
  entity: "character",
  ref: "phil-coulson",
  field: "appearances",
  next: ["the-consultant", "a-funny-thing-thors-hammer"],
  source: "one-shots-wiki",
});
log({
  kind: "changed",
  entity: "character",
  ref: "peggy-carter",
  field: "appearances",
  next: ["agent-carter-one-shot"],
  source: "one-shots-wiki",
});

// ---------------------------------------------------------------- seasons (filled by the episode sync)
type SeasonCfg = [project: string, season: number, page: string | null, section?: string, extra?: Any];
const cfg: SeasonCfg[] = [
  ["wandavision", 1, "WandaVision"],
  ["falcon-and-winter-soldier", 1, "The Falcon and the Winter Soldier"],
  ["loki", 1, "Loki season 1"],
  ["loki", 2, "Loki season 2"],
  ["what-if", 1, "What If...? season 1"],
  ["what-if", 2, "What If...? season 2"],
  ["what-if", 3, "What If...? season 3"],
  ["hawkeye", 1, "Hawkeye (miniseries)"],
  ["moon-knight", 1, "Moon Knight (miniseries)"],
  ["ms-marvel", 1, "Ms. Marvel (miniseries)"],
  ["she-hulk", 1, "She-Hulk: Attorney at Law"],
  ["secret-invasion", 1, "Secret Invasion (miniseries)"],
  ["echo", 1, "Echo (miniseries)"],
  ["agatha-all-along", 1, "Agatha All Along"],
  ["daredevil-born-again", 1, "Daredevil: Born Again season 1"],
  [
    "daredevil-born-again",
    2,
    "Daredevil: Born Again season 2",
    undefined,
    {
      nextSeason: {
        status: "announced",
        note: "A third and final season is in post-production.",
        source: "born-again-s3-wiki",
        project: "daredevil-born-again-s3",
      },
    },
  ],
  [
    "daredevil-born-again-s3",
    3,
    "Daredevil: Born Again season 3",
    undefined,
    { nextSeason: { status: "concluded", note: "Announced as the final season.", source: "born-again-s3-wiki" } },
  ],
  ["ironheart", 1, "Ironheart (miniseries)"],
  [
    "wonder-man",
    1,
    "Wonder Man (TV series)",
    undefined,
    {
      nextSeason: {
        status: "cancelled",
        note: "Renewed in March 2026, then cancelled in July 2026 before a writers' room opened.",
        source: "wonder-man-cancel-gamesradar",
      },
    },
  ],
  [
    "visionquest",
    1,
    "VisionQuest",
    undefined,
    {
      announcedEpisodes: 8,
      announcedSource: "visionquest-wiki",
      releaseTime: { time: "18:00", zone: "America/Los_Angeles", source: "visionquest-time-inverse" },
      nextSeason: {
        status: "concluded",
        note: "The final part of the WandaVision trilogy.",
        source: "visionquest-wiki",
      },
    },
  ],
  ["i-am-groot", 1, "I Am Groot", "Season 1"],
  ["i-am-groot", 2, "I Am Groot", "Season 2"],
  ["eyes-of-wakanda", 1, "Eyes of Wakanda"],
  [
    "marvel-zombies",
    1,
    "Marvel Zombies (TV series)",
    "Season 1",
    {
      nextSeason: {
        status: "announced",
        note: "Continues as three yearly two-part specials.",
        source: "marvel-zombies-wiki",
        project: "marvel-zombies-winter-soldier",
      },
    },
  ],
  [
    "marvel-zombies-winter-soldier",
    1,
    "Marvel Zombies (TV series)",
    "The Winter Soldier",
    { announcedEpisodes: 2, announcedSource: "marvel-zombies-wiki" },
  ],
  [
    "marvel-zombies-fist-of-khonshu",
    1,
    "Marvel Zombies (TV series)",
    "The Fist of Khonshu",
    { announcedEpisodes: 2, announcedSource: "marvel-zombies-wiki" },
  ],
  [
    "marvel-zombies-last-guardian",
    1,
    "Marvel Zombies (TV series)",
    "The Last Guardian",
    { announcedEpisodes: 2, announcedSource: "marvel-zombies-wiki" },
  ],
  [
    "your-friendly-neighborhood-spider-man",
    1,
    "Your Friendly Neighborhood Spider-Man season 1",
    undefined,
    {
      nextSeason: {
        status: "announced",
        note: "Season 2 premieres January 13, 2027.",
        source: "yfnsm-s2-wiki",
        project: "yfnsm-season-2",
      },
    },
  ],
  [
    "yfnsm-season-2",
    2,
    "Your Friendly Neighborhood Spider-Man season 2",
    undefined,
    {
      nextSeason: {
        status: "in-development",
        note: "A third season is in development.",
        source: "tv-wiki",
        project: "yfnsm-season-3",
      },
    },
  ],
  ["yfnsm-season-3", 3, null],
  ["x-men-97", 1, "X-Men '97 season 1"],
  [
    "x-men-97",
    2,
    "X-Men '97 season 2",
    undefined,
    {
      nextSeason: {
        status: "announced",
        note: "Season 3 is complete and due in 2027; season 4 is in production for 2028.",
        source: "xmen97-s34-gamesradar",
        project: "x-men-97-season-3",
      },
    },
  ],
  ["x-men-97-season-3", 3, null],
  ["x-men-97-season-4", 4, null],
  ["daredevil-netflix", 1, "Daredevil season 1"],
  ["daredevil-netflix", 2, "Daredevil season 2"],
  [
    "daredevil-netflix",
    3,
    "Daredevil season 3",
    undefined,
    {
      nextSeason: {
        status: "announced",
        note: "Continued by Daredevil: Born Again.",
        project: "daredevil-born-again",
        source: "disney-timeline",
      },
    },
  ],
  ["jessica-jones", 1, "Jessica Jones season 1"],
  ["jessica-jones", 2, "Jessica Jones season 2"],
  ["jessica-jones", 3, "Jessica Jones season 3"],
  ["luke-cage", 1, "Luke Cage season 1"],
  ["luke-cage", 2, "Luke Cage season 2"],
  ["iron-fist", 1, "Iron Fist season 1"],
  ["iron-fist", 2, "Iron Fist season 2"],
  ["the-defenders", 1, "The Defenders (miniseries)"],
  ["punisher-netflix", 1, "The Punisher season 1"],
  ["punisher-netflix", 2, "The Punisher season 2"],
  ...[1, 2, 3, 4, 5, 6, 7].map((n): SeasonCfg => ["agents-of-shield", n, `Agents of S.H.I.E.L.D. season ${n}`]),
  ["agent-carter", 1, "Agent Carter season 1"],
  ["agent-carter", 2, "Agent Carter season 2"],
  ["inhumans", 1, "Inhumans (TV series)"],
  ["runaways", 1, "Runaways (TV series)", "Season 1"],
  ["runaways", 2, "Runaways (TV series)", "Season 2"],
  ["runaways", 3, "Runaways (TV series)", "Season 3"],
  ["cloak-and-dagger", 1, "Cloak & Dagger season 1"],
  ["cloak-and-dagger", 2, "Cloak & Dagger season 2"],
  ["helstrom", 1, "Helstrom (TV series)"],
  ...[1, 2, 3, 4, 5].map((n): SeasonCfg => [
    "x-men-animated-series",
    n,
    "List of X-Men: The Animated Series episodes",
    `Season ${n}`,
  ]),
  ["legion", 1, "Legion season 1"],
  ["legion", 2, "Legion season 2"],
  ["legion", 3, "Legion season 3"],
  ["the-gifted", 1, "The Gifted season 1"],
  ["the-gifted", 2, "The Gifted season 2"],
  ["spider-noir", 1, "Spider-Noir", undefined, { announcedEpisodes: 8, announcedSource: "spider-noir-tvinsider" }],
];
S("visionquest-wiki", "Wikipedia — VisionQuest", wiki("VisionQuest"), "reference");
const seasons = cfg.map(([project, season, page, section, extra]) => ({
  project,
  season,
  wikipedia: page,
  ...(section ? { section } : {}),
  announcedEpisodes: null,
  ...extra,
  episodes: [],
}));

// ---------------------------------------------------------------- write
for (const f of files) write(`data/projects/${f}.json`, byFile[f]);
write("data/sources.json", sources);
write("data/universes.json", universes);
write("data/storylines.json", storylines);
write("data/upcoming.json", upcomingFile);
write("data/canon.json", canon);
write("data/connections.json", {
  _format: "Each relationship: from, to, type, note, confidence, source ('on-screen' or a source id).",
  connections,
});
write("data/characters.json", characters);
write("data/seasons.json", seasons);
write("data/history.json", history);
write("data/review.json", {
  conflicts: [],
  candidates: [],
  unverified: [
    {
      ref: "blade-mcu",
      claim: "Status: cancelled",
      reason:
        "Based on interviews with Kevin Feige and Mahershala Ali (July 2026); no formal studio announcement found.",
    },
    {
      ref: "avengers-secret-wars",
      claim: "Filming start",
      reason: "Insider reports conflict on whether principal photography began in late 2026.",
    },
    {
      ref: "endgame-encore",
      claim: "Runtime ~185 min and Disney+ availability",
      reason: "From a cinema listing and secondary coverage; no official runtime or streaming date found.",
    },
    {
      ref: "one-shots",
      claim: "Placement on Disney+'s MCU timeline",
      reason: "Reported by SYFY WIRE; marvel.com and Disney+ pages could not be read by our tools.",
    },
    {
      ref: "daredevil-born-again-s3",
      claim: "Episode count",
      reason: "Eight episodes reported by press; not announced officially.",
    },
    {
      ref: "marvel.com",
      claim: "Primary-source verification",
      reason: "marvel.com returns HTTP 403 to automated clients, so official pages were cited but not machine-checked.",
    },
  ],
});
write("data/verification.json", { checked: null, projects: {} });
write("data/sync-state.json", { lastRun: null, ok: true, summary: {} });
console.log(
  `projects: ${all().length}, connections: ${connections.length}, seasons: ${seasons.length}, history entries: ${history.length}`,
);
