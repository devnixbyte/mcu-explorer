/**
 * One-off migration (3 December 2026): Avengers: Doomsday moves from post-production to awaiting
 * release. The BBFC classified the finished film on 3 December 2026 (151 minutes), so post-production
 * is complete; it opens in UK cinemas on 16 December and in the US on 18 December 2026.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-03-doomsday-awaiting-release.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-03T21:00:00Z";
const ID = "avengers-doomsday";
const SOURCE = "doomsday-bbfc";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("sync1203d-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `sync1203d-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

const projects: Any[] = read("data/projects/upcoming.json");
const p = projects.find((x) => x.id === ID);
if (!p) throw new Error(`no project ${ID}`);
const set = (field: string, next: string, kind: "status" | "changed") => {
  if (p[field] === next) return;
  log({ kind, entity: "project", ref: ID, field, previous: p[field] ?? null, next, source: SOURCE });
  p[field] = next;
};
set("status", "upcoming", "status");
set("statusNote", "Finished and classified by the BBFC on 3 December 2026; in UK cinemas 16 December, US 18 December", "changed");

const upcoming: Any = read("data/upcoming.json");
const e = upcoming.entries.find((x: Any) => x.project === ID);
if (!e) throw new Error(`no upcoming entry ${ID}`);
const production = "Complete. Filming ran from April to September 2025 at Pinewood Studios, and the BBFC classified the finished film on 3 December 2026 (151 minutes). Opens in UK cinemas on 16 December and in the US on 18 December 2026.";
if (e.production !== production) {
  log({ kind: "changed", entity: "upcoming", ref: ID, field: "production", previous: e.production, next: production, source: SOURCE });
  e.production = production;
}

write("data/projects/upcoming.json", projects);
write("data/upcoming.json", upcoming);
write("data/history.json", history);
console.log(`${n} history entries`);
