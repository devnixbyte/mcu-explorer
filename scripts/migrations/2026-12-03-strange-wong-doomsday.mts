/**
 * One-off migration (3 December 2026): Doctor Strange and Wong's Avengers: Doomsday status.
 * Research cutoff 3 Dec 2026.
 *
 *  - Sony's trailer for Spider-Man: Brand New Day's extended re-release (4 Dec 2026) shows Benedict
 *    Cumberbatch's Doctor Strange; Benedict Wong's Wong is reported in the same scene. The press reads
 *    it as a lead-in to Doomsday. The re-release itself is not recorded as a project.
 *  - Doomsday: Cumberbatch and Wong move from rumour to reported. No Marvel cast confirmation exists.
 *    Tom Holland stays a rumour.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-03-strange-wong-doomsday.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-03T20:00:00Z";
const TODAY = "2026-12-03";
const DOOM = "avengers-doomsday";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("sync1203c-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `sync1203c-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

// ---------------------------------------------------------------- sources
const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY });
};
S("bnd-extended-screenrant", "Screen Rant — Brand New Day's extended cut reveals Doctor Strange (Dec 2026)", "https://screenrant.com/spiderman-brand-new-day-extended-cut-doctor-strange-cameo-revealed/", "press");
S("bnd-extended-strange-cbm", "ComicBookMovie — Doctor Strange and Wong in the Brand New Day re-release, read as a Doomsday lead-in (Dec 2026)", "https://comicbookmovie.com/avengers/avengers-doomsday/avengers-doomsday-officially-adds-benedict-cumberbatchs-doctor-strange-to-its-cast-a231288", "press");
S("bnd-wiki", "Wikipedia — Spider-Man: Brand New Day", "https://en.wikipedia.org/wiki/Spider-Man:_Brand_New_Day", "reference");

// ---------------------------------------------------------------- upcoming entry
const upcoming: Any = read("data/upcoming.json");
const e = upcoming.entries.find((x: Any) => x.project === DOOM);
if (!e) throw new Error(`no upcoming entry ${DOOM}`);
const RUMOUR = /Benedict Cumberbatch and Tom Holland/;
const oldRumour = e.rumors.find((r: string) => RUMOUR.test(r));
if (oldRumour) {
  const next = "An appearance by Tom Holland has been speculated about but is not confirmed.";
  e.rumors = e.rumors.map((r: string) => (r === oldRumour ? next : r));
  log({ kind: "changed", entity: "upcoming", ref: DOOM, field: "rumors", previous: oldRumour, next, source: "bnd-extended-screenrant", note: "Cumberbatch moved to reported: Sony's Brand New Day re-release shows his Doctor Strange." });
}
const reportedLine = "Benedict Cumberbatch (Doctor Strange) and Benedict Wong (Wong) appear in a new scene in Spider-Man: Brand New Day's extended re-release (4 December 2026), which the press reads as leading into Doomsday. Marvel has not added them to the cast; Cumberbatch said in January 2025 that he is \"in the next one\".";
if (!e.reported.includes(reportedLine)) {
  e.reported.unshift(reportedLine);
  log({ kind: "changed", entity: "upcoming", ref: DOOM, field: "reported", previous: null, next: reportedLine, source: "bnd-extended-strange-cbm" });
}
e.sources = [...new Set([...e.sources, "bnd-extended-screenrant", "bnd-extended-strange-cbm"])];
upcoming.lastVerified = TODAY;

// ---------------------------------------------------------------- characters
const characters: Any[] = read("data/characters.json");
const up = (id: string, pid: string, state: "confirmed" | "reported", source: string) => {
  const c = characters.find((x) => x.id === id);
  if (!c) throw new Error(`no character ${id}`);
  if (c.upcoming.some(([p]: [string]) => p === pid)) return;
  c.upcoming.push([pid, state]);
  log({ kind: "changed", entity: "character", ref: id, field: "upcoming", previous: null, next: `${pid} (${state})`, source });
};
up("stephen-strange", DOOM, "reported", "bnd-extended-strange-cbm");
up("wong", DOOM, "reported", "bnd-extended-strange-cbm");

// ---------------------------------------------------------------- review queue
const review: Any = read("data/review.json");
const queue = (ref: string, claim: string, reason: string) => {
  if (!review.unverified.some((u: Any) => u.ref === ref && u.claim === claim)) review.unverified.push({ ref, claim, reason });
};
queue(DOOM, "Benedict Cumberbatch and Benedict Wong are in the cast", "Based on their scene in Brand New Day's extended re-release. No Marvel cast confirmation.");

write("data/sources.json", sources);
write("data/upcoming.json", upcoming);
write("data/characters.json", characters);
write("data/review.json", review);
write("data/history.json", history);
console.log(`${n} history entries; ${sources.length} sources; ${review.unverified.length} unverified`);
