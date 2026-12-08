/**
 * One-off migration (3 December 2026): a check of every upcoming project against news up to
 * 3 Dec 2026, after `pnpm sync` refreshed the references.
 *
 *  - Shang-Chi 2: writer Dave Callaham said on the Escape Hatch podcast (late Nov 2026) that the
 *    sequel is in early stages with "real movement". Marvel has named no director, date or title.
 *  - Beyond the Spider-Verse: a first trailer is widely expected on 7 December 2026 (a glitch on
 *    Sony's Spidey Tracker site, a source-code image, insider and third-party posts). Sony has not
 *    announced it, so it is recorded as reported.
 *  - Avengers: Doomsday runtime: the reference rounds to 150 min; the BBFC's own record says
 *    151m 2s, so the curated "151 min" stays. The sync's conflict stays in the review queue (the
 *    sync would raise it again if removed); it changes nothing on the page.
 *  - Checked with no change: Secret Wars (filming start still disputed, January vs February 2027;
 *    release 17 Dec 2027 unchanged), YFNSM season 2 (13 Jan 2027), Daredevil: Born Again season 3
 *    (March 2027 expected, no date), X-Men '97 seasons 3–4 (2027, 2028), X-Men (5 May 2028), Ghost
 *    Rider (28 Jul 2028), Black Panther 3 (15 Dec 2028), Armor Wars, Zodiac, the Marvel Zombies specials.
 *  - Not recorded: Ben Wang as Iceman in X-Men (no source found that reports it).
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-03-upcoming-check.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-03T22:00:00Z";
const TODAY = "2026-12-03";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("sync1203e-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `sync1203e-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY });
};
S("shang-chi-2-callaham-9to5", "9to5Marvel — Shang-Chi 2: Dave Callaham on the sequel's progress (updated 26 Nov 2026)", "https://www.9to5marvel.com/shang-chi-2-release-date-cast-everything-we-know/", "press");
S("btsv-trailer-sfcrowsnest", "SFcrowsnest — Beyond the Spider-Verse trailer expected Monday 7 December (3 Dec 2026)", "https://sfcrowsnest.info/beyond-the-spider-verse-trailer-monday-7-december/", "press");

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

setEntry("shang-chi-2", "production", "In development. Writer Dave Callaham said in late November 2026 that the sequel is in early stages but getting \"real movement\". Marvel has not announced a director, release date or title.", "shang-chi-2-callaham-9to5");
setEntry("shang-chi-2", "reported", ["Destin Daniel Cretton and Dave Callaham are attached to write."], "shang-chi-2-callaham-9to5");
const btsv = entry("beyond-the-spider-verse");
setEntry("beyond-the-spider-verse", "reported", [...btsv.reported, "A first trailer is widely expected on 7 December 2026, after a glitch on Sony's Spidey Tracker site and insider reports. Sony has not announced it."], "btsv-trailer-sfcrowsnest");

for (const id of ["avengers-secret-wars", "yfnsm-season-2", "daredevil-born-again-s3", "x-men-97-season-3", "x-men-97-season-4", "x-men-mcu", "ghost-rider-2028", "black-panther-3", "armor-wars", "shang-chi-2", "beyond-the-spider-verse", "zodiac", "marvel-zombies-winter-soldier", "marvel-zombies-fist-of-khonshu", "marvel-zombies-last-guardian", "avengers-doomsday"])
  entry(id).checked = TODAY;
upcoming.lastVerified = TODAY;

write("data/sources.json", sources);
write("data/upcoming.json", upcoming);
write("data/history.json", history);
console.log(`${n} history entries`);
