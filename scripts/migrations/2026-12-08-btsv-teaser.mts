/**
 * One-off migration (8 December 2026): news since the 3 December check.
 *
 *  - Beyond the Spider-Verse: Sony showed the first teaser trailer at its CCXP panel in São Paulo
 *    on 4 December 2026 and attached it to select screenings of the Brand New Day re-release, with
 *    an online debut announced for 7 December (The Hollywood Reporter, Gizmodo, Deadline). A teaser
 *    poster (Miles Morales and the Prowler) was released the same day; it replaces the title card
 *    via `pnpm artwork`, reviewed in data/artwork-review.json. Lord and Miller said the film was
 *    designed for IMAX's 1.43:1 ratio; it opens in IMAX and premium large formats (Deadline).
 *    The synopsis now follows the official one quoted by Gizmodo. The "trailer expected on
 *    7 December" line is replaced by what happened. The full voice cast is recorded from the film's
 *    Wikipedia article, whose cast list is sourced to the studio's announcements.
 *  - Avengers: Doomsday: about 16 minutes of footage were screened at a global tour event
 *    (reported 4 December), and new clips were released, including one of Robert Downey Jr.'s Doctor
 *    Doom on Good Morning America and a Cyclops action clip (7 December). Recorded as promotion only.
 *  - Checked with no change: release dates of every other upcoming project.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-08-btsv-teaser.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-08T12:00:00Z";
const TODAY = "2026-12-08";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("sync1208-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `sync1208-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY });
};
S("btsv-trailer-thr", "The Hollywood Reporter — Beyond the Spider-Verse reveals first trailer at CCXP (4 Dec 2026)", "https://www.hollywoodreporter.com/movies/movie-news/spider-man-beyond-the-spider-verse-first-trailer-1236769770/", "press");
S("btsv-trailer-gizmodo", "Gizmodo — The first Beyond the Spider-Verse trailer is now in theaters (4 Dec 2026)", "https://gizmodo.com/the-first-spider-man-beyond-the-spider-verse-trailer-is-now-in-theaters-2000849345", "press");
S("btsv-imax-deadline", "Deadline — Beyond the Spider-Verse first look; Lord and Miller on the IMAX format (4 Dec 2026)", "https://deadline.com/2026/12/spider-man-beyond-the-spider-verse-trailer-preview-phil-lord-chris-miller-1237241279/", "press");
S("doomsday-footage-shh", "SuperHeroHype — Avengers: Doomsday's first 16 minutes screened (4 Dec 2026)", "https://www.superherohype.com/movies/712229-avengers-doomsday-16-minute-footage-fan-reactions", "press");
S("doomsday-cyclops-clip", "Yahoo / ComingSoon — Avengers: Doomsday Cyclops clip (7 Dec 2026)", "https://www.yahoo.com/entertainment/movies/trailers/articles/avengers-doomsday-trailer-cyclops-action-103337031.html", "press");

// ---- Projects
const file = "data/projects/upcoming.json";
const projects: Any[] = read(file);
const p = projects.find((x) => x.id === "beyond-the-spider-verse");
if (!p) throw new Error("no beyond-the-spider-verse");
const setP = (k: string, v: unknown, source: string) => {
  if (JSON.stringify(p[k]) === JSON.stringify(v)) return;
  log({ kind: "changed", entity: "project", ref: p.id, field: k, previous: p[k] ?? null, next: v, source });
  p[k] = v;
  if (!p.sources.includes(source)) p.sources.push(source);
};
const CAST: [string, string][] = [
  ["Shameik Moore", "Miles Morales / Spider-Man (voice)"],
  ["Oscar Isaac", "Miguel O'Hara / Spider-Man 2099 (voice)"],
  ["Hailee Steinfeld", "Gwen Stacy / Spider-Gwen (voice)"],
  ["Jharrel Jerome", "Miles G. Morales / The Prowler (voice)"],
  ["Jake Johnson", "Peter B. Parker / Spider-Man (voice)"],
  ["Nicolas Cage", "Peter Parker / Spider-Man Noir (voice)"],
  ["Karan Soni", "Pavitr Prabhakar / Spider-Man India (voice)"],
  ["John Mulaney", "Peter Porker / Spider-Ham (voice)"],
  ["Daniel Kaluuya", "Hobie Brown / Spider-Punk (voice)"],
  ["Kimiko Glenn", "Peni Parker / SP//dr (voice)"],
  ["Brian Tyree Henry", "Jefferson Morales (voice)"],
  ["Luna Lauren Vélez", "Rio Morales (voice)"],
  ["Mahershala Ali", "Aaron Davis (voice)"],
  ["Jason Schwartzman", "Dr. Johnathon Ohnn / The Spot (voice)"],
  ["Liev Schreiber", "Wilson Fisk / Kingpin (voice)"],
];
setP("cast", CAST, "btsv-wiki");
setP(
  "synopsis",
  "The conclusion of the Spider-Verse trilogy. Hunted by Miguel O'Hara's Spider Society, Miles Morales is trapped in a universe where he meets the Prowler, while his father's life is at stake.",
  "btsv-trailer-gizmodo",
);
write(file, projects);

// ---- Upcoming entries
const upcoming: Any = read("data/upcoming.json");
const entry = (id: string) => {
  const e = upcoming.entries.find((x: Any) => x.project === id);
  if (!e) throw new Error(`no upcoming entry ${id}`);
  return e;
};
const setEntry = (id: string, k: string, v: unknown, source: string) => {
  const e = entry(id);
  if (JSON.stringify(e[k]) === JSON.stringify(v)) return;
  log({ kind: "changed", entity: "upcoming", ref: id, field: k, previous: e[k] ?? null, next: v, source });
  e[k] = v;
  if (!e.sources.includes(source)) e.sources.push(source);
};

setEntry(
  "beyond-the-spider-verse",
  "production",
  "Production stage not verified. The first teaser trailer and teaser poster were released on 4 December 2026. Designed for IMAX's 1.43:1 ratio, it is the first Sony animated film released in IMAX and premium large formats.",
  "btsv-imax-deadline",
);
setEntry(
  "beyond-the-spider-verse",
  "reported",
  ["The date moved from June 4 to June 25, then to June 18, 2027, per trade reports."],
  "btsv-trailer-thr",
);
setEntry("beyond-the-spider-verse", "confirmedCast", CAST, "btsv-wiki");
setEntry(
  "beyond-the-spider-verse",
  "promo",
  [
    { label: "First teaser trailer, CCXP, 4 December 2026 (The Hollywood Reporter)", url: "https://www.hollywoodreporter.com/movies/movie-news/spider-man-beyond-the-spider-verse-first-trailer-1236769770/" },
    { label: "Teaser poster and trailer in theaters; online debut announced for 7 December (Gizmodo)", url: "https://gizmodo.com/the-first-spider-man-beyond-the-spider-verse-trailer-is-now-in-theaters-2000849345" },
    { label: "Lord and Miller on the IMAX format (Deadline)", url: "https://deadline.com/2026/12/spider-man-beyond-the-spider-verse-trailer-preview-phil-lord-chris-miller-1237241279/" },
  ],
  "btsv-trailer-thr",
);

const dd = entry("avengers-doomsday");
setEntry(
  "avengers-doomsday",
  "promo",
  [
    ...dd.promo,
    { label: "First 16 minutes screened at a global tour event, 4 December 2026 (SuperHeroHype)", url: "https://www.superherohype.com/movies/712229-avengers-doomsday-16-minute-footage-fan-reactions" },
    { label: "New clips, including Cyclops, 7 December 2026 (ComingSoon via Yahoo)", url: "https://www.yahoo.com/entertainment/movies/trailers/articles/avengers-doomsday-trailer-cyclops-action-103337031.html" },
  ],
  "doomsday-footage-shh",
);

for (const e of upcoming.entries) e.checked = TODAY;
upcoming.lastVerified = TODAY;

write("data/sources.json", sources);
write("data/upcoming.json", upcoming);
write("data/history.json", history);
console.log(`${n} history entries`);
