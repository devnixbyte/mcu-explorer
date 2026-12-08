/**
 * Database completeness statistics.
 *   pnpm data:audit               the working data
 *   pnpm data:audit --ref=HEAD    the data as committed at a git ref (for before/after comparisons)
 *   pnpm data:audit --json        machine-readable output
 * Counts come from the data files themselves, the same records every page reads.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url).pathname;
const ref = process.argv.find((a) => a.startsWith("--ref="))?.split("=")[1];
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const read = (f: string): Any => {
  try {
    return JSON.parse(ref ? execFileSync("git", ["show", `${ref}:${f}`], { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 }) : readFileSync(`${root}${f}`, "utf8"));
  } catch {
    return {};
  }
};
const list = (v: Any, key: string): Any[] => (Array.isArray(v) ? v : (v[key] ?? []));

const projects = ["mcu-films", "mcu-series", "legacy", "upcoming"].flatMap((f) => list(read(`data/projects/${f}.json`), "projects"));
const characters = list(read("data/characters.json"), "characters");
const universes = list(read("data/universes.json"), "universes");
const connections = list(read("data/connections.json"), "connections");
const sources = list(read("data/sources.json"), "sources");
const seasons = list(read("data/seasons.json"), "seasons");
const review = read("data/review.json");
const verification = read("data/verification.json");
const artwork = read("data/artwork.json");
const history = list(read("data/history.json"), "history");

const count = <T,>(xs: T[], f: (x: T) => unknown) => xs.filter(f).length;
const by = <T,>(xs: T[], f: (x: T) => string) => xs.reduce<Record<string, number>>((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {});
const sourceKind = new Map(sources.map((s) => [s.id, s.kind]));
const episodic = projects.filter((p) => /episode|season|shorts/i.test(p.runtime ?? ""));
const out = ["released", "completed", "ongoing"];

const stats = {
  projects: {
    total: projects.length,
    byStatus: by(projects, (p) => p.status),
    byType: by(projects, (p) => p.type),
    withReleaseDate: count(projects, (p) => p.release),
    releasedWithRuntime: count(projects.filter((p) => out.includes(p.status)), (p) => !/not (officially )?announced/i.test(p.runtime ?? "")),
    released: count(projects, (p) => out.includes(p.status)),
    withChronologicalPlacement: count(projects, (p) => p.chrono !== null && p.chrono !== undefined),
    withOwnSources: count(projects, (p) => p.sources?.length),
    withOfficialSource: count(projects, (p) => (p.sources ?? []).some((s: string) => ["official", "on-screen"].includes(sourceKind.get(s)))),
    withReferenceCheck: Object.keys(verification.projects ?? {}).length,
    referenceMismatches: (Object.values(verification.projects ?? {}) as Any[]).flatMap((v) => Object.values(v.checks ?? {}) as Any[]).filter((c) => c.status === "mismatch").length,
    seriesWithEpisodeData: count(episodic, (p) => seasons.some((s) => s.project === p.id && s.episodes?.length)),
    series: episodic.length,
    episodes: seasons.reduce((n, s) => n + (s.episodes?.length ?? 0), 0),
    artworkVerified: count(Object.values(artwork.projects ?? {}) as Any[], (r) => r.status === "verified"),
    artworkMissing: count(Object.values(artwork.projects ?? {}) as Any[], (r) => r.status === "missing"),
    backdrops: count(Object.values(artwork.projects ?? {}) as Any[], (r) => r.backdrop?.src),
    streamingRecords: 0,
  },
  characters: {
    total: characters.length,
    variantsGrouped: count(characters, (c) => c.identity),
    withPortrait: count(characters, (c) => artwork.portraits?.[String(c.actors?.[0] ?? "").replace(/\s*\(.*\)$/, "")]?.src),
    withRelationships: count(characters, (c) => c.relationships?.length),
  },
  universes: {
    total: universes.length,
    byRole: by(universes, (u) => u.role ?? "universe"),
    withPrimaryEarthNumber: count(universes, (u) => u.earth?.primary),
    designationsByVerification: by(
      universes.flatMap((u) => [u.earth?.primary, ...(u.earth?.alternates ?? [])].filter(Boolean)),
      (d: Any) => d.verification,
    ),
  },
  connections: { total: connections.length, byConfidence: by(connections, (c) => c.confidence) },
  sources: { total: sources.length, byKind: by(sources, (s) => s.kind) },
  review: {
    conflicts: (review.conflicts ?? []).length,
    candidates: (review.candidates ?? []).length,
    unverified: (review.unverified ?? []).length,
    dismissed: (review.dismissed ?? []).length,
  },
  history: history.length,
};

if (process.argv.includes("--json")) console.log(JSON.stringify(stats, null, 2));
else {
  const flat = (o: Any, pre = ""): [string, unknown][] =>
    Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${pre}${k}.`) : [[`${pre}${k}`, v]]));
  for (const [k, v] of flat(stats)) console.log(`${k.padEnd(48)} ${v}`);
}
