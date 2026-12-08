/**
 * One-off migration (23 November 2026): splits the single Fox X-Men universe record into the
 * continuities the films themselves establish.
 *
 *  - Fox X-Men cinematic continuity: an organisational franchise grouping (not an Earth).
 *  - Shared history before 1973: First Class, and Days of Future Past as the bridging record whose
 *    1973 events cause the divergence.
 *  - Original timeline: the original trilogy, X-Men Origins: Wolverine and The Wolverine.
 *  - Revised timeline (Earth-10005, as Deadpool & Wolverine names Wade's world): Apocalypse,
 *    Dark Phoenix, the Deadpool films and The New Mutants. Keeps the existing id "earth-10005", so
 *    every reference to it still resolves.
 *  - Logan's future: shown as a period of Earth-10005, because Deadpool & Wolverine places the death
 *    of the Logan Wolverine in Wade's universe on screen.
 *  - Deadpool 2's altered timeline: recorded as a related alternate; whether it is a separate reality
 *    or an overwritten one is disputed, and the film itself stays on Earth-10005.
 *
 * Numbers proposed for these records (Earth-41578, Earth-17315, Earth-41633) were checked: 41578
 * could not be traced to any source; 17315 and 41633 come only from fan databases, so they are kept
 * as unconfirmed alternates and never used as a primary designation.
 *
 * Projects keep their ids, posters, descriptions, canon classifications and connections; only their
 * universe assignment changes. Every change is recorded in data/history.json.
 * Run: pnpm exec tsx scripts/migrations/2026-11-23-fox-x-men-continuity.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const universes: Any[] = read("data/universes.json");
if (universes.some((u) => u.id === "fox-x-men")) {
  console.error("Migration already applied (fox-x-men exists).");
  process.exit(1);
}
const AT = "2026-11-23T14:00:00Z";
const TODAY = "2026-11-23";

// ---------------------------------------------------------------- sources
const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string, extra: Any = {}) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY, ...extra });
};
S("wiki-dofp", "Wikipedia — X-Men: Days of Future Past", "https://en.wikipedia.org/wiki/X-Men:_Days_of_Future_Past", "reference");
S("wiki-x-men-film-series", "Wikipedia — X-Men (film series)", "https://en.wikipedia.org/wiki/X-Men_(film_series)", "reference");
S(
  "slashfilm-dw-fox-characters",
  "/Film — Deadpool & Wolverine finally confirms exactly where in the multiverse Fox's X-Men characters exist",
  "https://slashfilm.com/1626342/deadpool-and-wolverine-timeline-explained-fox-x-men-characters",
  "press",
  { publisher: "/Film" },
);
S(
  "slashfilm-dw-logan-ending",
  "/Film — Deadpool & Wolverine gives Logan's ending a twist",
  "https://slashfilm.com/1626101/deadpool-wolverine-logan-ending-mcu-canon",
  "press",
  { publisher: "/Film" },
);
S(
  "nerdist-dw-anchor",
  "Nerdist — Deadpool & Wolverine's revelations about the TVA (anchor beings)",
  "https://nerdist.com/article/deadpool-and-wolverine-tva-mcu-future-anchor-being/",
  "press",
  { publisher: "Nerdist" },
);
S(
  "looper-deadpool-timeline",
  "Looper — Deadpool's entire movie timeline explained (fan designation Earth-41633)",
  "https://www.looper.com/1576809/deadpool-entire-movie-timeline-explained",
  "interpretation",
  { publisher: "Looper" },
);
S(
  "fandom-earth-17315",
  "Marvel Database (Fandom) — Earth-17315 (fan-assigned designation for Logan)",
  "https://marvel.fandom.com/wiki/Earth-17315",
  "interpretation",
  { publisher: "Marvel Database (Fandom)" },
);

// ---------------------------------------------------------------- universe records
const fox = universes.find((u) => u.id === "earth-10005")!;
const index = universes.indexOf(fox);
const base = { kind: "legacy", group: "fox-x-men", lineage: [] as Any[] };
const earth = (e: Any) => ({ alternates: [], firstAppearance: null, lastVerified: TODAY, ...e });

const franchise = {
  id: "fox-x-men",
  name: "Fox X-Men cinematic continuity",
  tagline: "Franchise grouping, not an Earth",
  color: "#facc15",
  kind: "legacy",
  description:
    "20th Century Fox's X-Men films (2000–2020) and Deadpool & Wolverine: a shared history that splits in 1973 into the original and the revised timelines, plus related realities.",
  role: "franchise",
  group: null,
  lineage: [],
  earth: earth({
    primary: null,
    continuityType: "grouping",
    note: "An organisational franchise grouping of several continuities; it is not a universe and has no Earth designation.",
  }),
};
const shared = {
  ...base,
  id: "fox-shared-history",
  name: "Shared X-Men history (before 1973)",
  tagline: "Common to both timelines until 1973",
  color: "#fde68a",
  description:
    "The history both Fox X-Men timelines share until 1973, when the events of Days of Future Past change the future. Days of Future Past is kept here as the bridging record: its 1973 events are the divergence.",
  role: "shared-history",
  earth: earth({
    primary: null,
    continuityType: "film",
    note: "History shared by the original and the revised timelines, not a separate Earth.",
  }),
};
const DIVERGENCE = {
  relation: "diverges-from",
  universe: "fox-shared-history",
  at: "days-of-future-past",
  year: 1973,
  confidence: "officially-confirmed",
  source: "on-screen",
  evidence: ["wiki-dofp", "wiki-x-men-film-series"],
};
const original = {
  ...base,
  id: "fox-original-timeline",
  name: "Original X-Men timeline",
  tagline: "The history before Days of Future Past changed it",
  color: "#f59e0b",
  description:
    "The original Fox X-Men history: the first trilogy, X-Men Origins: Wolverine and The Wolverine, leading to the Sentinel future shown in Days of Future Past, which the 1973 intervention erases.",
  role: "universe",
  lineage: [
    {
      ...DIVERGENCE,
      note: "The unaltered history after 1973, leading to the Sentinel future of 2023 that Days of Future Past erases.",
    },
  ],
  earth: earth({
    primary: null,
    continuityType: "film",
    note: "No official Earth number has been established for the original timeline. (A number proposed during this audit, Earth-41578, could not be traced to any source.)",
  }),
};
Object.assign(fox, {
  name: "Revised X-Men timeline",
  tagline: "After Days of Future Past · the Deadpool films' world",
  description:
    "The Fox X-Men history as changed in 1973 by Days of Future Past: Apocalypse, Dark Phoenix, the Deadpool films and The New Mutants. Deadpool & Wolverine calls Wade Wilson's world Earth-10005.",
  role: "universe",
  group: "fox-x-men",
  lineage: [
    {
      ...DIVERGENCE,
      note: "The history as changed by Wolverine's 1973 intervention in Days of Future Past; the film ends in this revised future.",
    },
  ],
});
fox.earth.primary.note =
  "Deadpool & Wolverine gives the number to Wade's world, where the Deadpool films are set; it is applied here to the revised timeline. The film does not say whether the original timeline shares it.";
const logan = {
  ...base,
  id: "fox-logan-future",
  name: "Logan's future (2029)",
  tagline: "A later period of Earth-10005",
  color: "#a16207",
  description:
    "The 2029 of Logan, where an old Logan and Charles Xavier protect Laura. Deadpool & Wolverine places this Wolverine's death in Wade's universe, so it is shown as a period of Earth-10005, not as a separate Earth.",
  role: "segment",
  lineage: [
    {
      relation: "part-of",
      universe: "earth-10005",
      at: "deadpool-and-wolverine",
      note: "Deadpool & Wolverine: Wade digs up the grave of the Logan Wolverine in his own universe, and the TVA says Earth-10005 is dying because its anchor being, Logan, has died.",
      confidence: "officially-confirmed",
      source: "slashfilm-dw-fox-characters",
      evidence: ["slashfilm-dw-logan-ending", "nerdist-dw-anchor"],
    },
  ],
  earth: earth({
    primary: null,
    continuityType: "film",
    alternates: [
      {
        number: "Earth-17315",
        type: "unconfirmed",
        appearsIn: "Fan-assigned by the Marvel Database (Fandom) for Logan; not used in the film or in an official publication.",
        date: null,
        source: "fandom-earth-17315",
        evidence: [],
        verification: "unverified",
      },
    ],
    note: "Not a separate Earth on screen: Deadpool & Wolverine places it in Earth-10005's history.",
  }),
};
const deadpool2 = {
  ...base,
  id: "fox-deadpool-2-altered",
  name: "Deadpool 2's altered timeline",
  tagline: "Erased or branched by Wade's time travel",
  color: "#fb7185",
  description:
    "The timeline Wade Wilson changes with Cable's time-travel device at the end of Deadpool 2. Whether it survives as a separate reality or is simply overwritten is disputed; the film itself remains on Earth-10005, where Deadpool & Wolverine places the earlier Deadpool films.",
  role: "alternate",
  lineage: [
    {
      relation: "altered-from",
      universe: "earth-10005",
      at: "deadpool-2",
      note: "Wade travels back in time at the end of Deadpool 2 and alters events. That this leaves a separate reality, rather than rewriting Earth-10005, is a fan interpretation.",
      confidence: "unconfirmed",
      source: "looper-deadpool-timeline",
      evidence: ["gamesradar-dw-canon"],
    },
  ],
  earth: earth({
    primary: null,
    continuityType: "film",
    alternates: [
      {
        number: "Earth-41633",
        type: "unconfirmed",
        appearsIn: "Fan-community designation for Deadpool 2's altered timeline; not traced to an official source.",
        date: null,
        source: "looper-deadpool-timeline",
        evidence: [],
        verification: "unverified",
      },
    ],
    note: "No official designation; sources disagree on whether this is a branch or an overwritten timeline.",
  }),
};
universes.splice(index, 0, franchise, shared, original);
universes.splice(universes.indexOf(fox) + 1, 0, logan, deadpool2);
for (const u of universes) {
  u.role ??= "universe";
  u.group ??= null;
  u.lineage ??= [];
}

// ---------------------------------------------------------------- project assignments
const ASSIGN: Record<string, { universe: string; why: string }> = {
  "x-men-first-class": { universe: "fox-shared-history", why: "Set in 1962, before the 1973 divergence; shared by both timelines." },
  "days-of-future-past": {
    universe: "fox-shared-history",
    why: "Bridging record: its 1973 events are the divergence (it shows both the original 2023 future and the revised one).",
  },
  "x-men": { universe: "fox-original-timeline", why: "The original timeline erased by Days of Future Past." },
  x2: { universe: "fox-original-timeline", why: "Direct sequel to X-Men, original timeline." },
  "x-men-last-stand": { universe: "fox-original-timeline", why: "Direct sequel to X2, original timeline." },
  "x-men-origins-wolverine": {
    universe: "fox-original-timeline",
    why: "Set 1845–1979; its 1979 events (Logan's adamantium and memory loss) happen only in the original history. Its pre-1973 part is shared history.",
  },
  "the-wolverine": { universe: "fox-original-timeline", why: "Set after The Last Stand; its post-credits scene leads into the original 2023 future of Days of Future Past." },
  "x-men-apocalypse": { universe: "earth-10005", why: "Set in 1983 in the revised timeline that follows Days of Future Past." },
  "dark-phoenix": { universe: "earth-10005", why: "Direct sequel to Apocalypse (1992), revised timeline." },
  deadpool: { universe: "earth-10005", why: "Deadpool & Wolverine places the earlier Deadpool films in Wade's world, Earth-10005." },
  "deadpool-2": { universe: "earth-10005", why: "Deadpool & Wolverine places the earlier Deadpool films in Wade's world, Earth-10005." },
  "new-mutants": {
    universe: "earth-10005",
    why: "Loosely shares the Fox X-Men setting (connection: strongly supported); its year is not stated, so it is unplaced in the timeline.",
  },
  "deadpool-and-wolverine": { universe: "earth-10005", why: "Set mostly on Earth-10005, which the film names." },
  logan: { universe: "fox-logan-future", why: "Set in 2029; Deadpool & Wolverine places this Wolverine's death in Earth-10005's history." },
};
const history: Any[] = read("data/history.json");
let seq = 0;
const log = (e: Any) => history.push({ id: `fox-${String(++seq).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });
const files = ["mcu-films", "mcu-series", "legacy", "upcoming"];
const moved = new Set<string>();
for (const f of files) {
  const list: Any[] = read(`data/projects/${f}.json`);
  for (const p of list) {
    const a = ASSIGN[p.id];
    if (!a) continue;
    if (p.universe !== "earth-10005") throw new Error(`${p.id} expected in earth-10005, found ${p.universe}`);
    if (a.universe !== p.universe)
      log({ kind: "changed", entity: "project", ref: p.id, field: "universe", previous: p.universe, next: a.universe, source: "wiki-x-men-film-series", note: a.why });
    p.universe = a.universe;
    moved.add(p.id);
  }
  write(`data/projects/${f}.json`, list);
}
const missing = Object.keys(ASSIGN).filter((id) => !moved.has(id));
if (missing.length) throw new Error(`Projects not found: ${missing.join(", ")}`);

// First appearances follow the new assignments.
const projects: Any[] = files.flatMap((f) => read(`data/projects/${f}.json`));
for (const u of universes) {
  const first = projects.filter((p) => p.universe === u.id && p.release).sort((a, b) => a.release.localeCompare(b.release))[0];
  if (u.role !== "franchise") u.earth.firstAppearance = first?.id ?? null;
}
for (const u of [franchise, shared, original, logan, deadpool2])
  log({ kind: "added", entity: "universe", ref: u.id, next: u.name, source: u.lineage[0]?.source ?? "wiki-x-men-film-series", note: u.description });
log({ kind: "changed", entity: "universe", ref: "earth-10005", field: "name", previous: "Fox X-Men universe", next: fox.name, note: "Now the revised timeline only." });

const review: Any = read("data/review.json");
review.unverified.push(
  { ref: "fox-original-timeline", claim: "Earth-41578", reason: "Proposed for the original timeline but not found in any source, official or fan; not recorded." },
  { ref: "fox-logan-future", claim: "Earth-17315 / separate Earth", reason: "Fan-database number only; Deadpool & Wolverine places Logan's death in Earth-10005, so it is shown as a period of Earth-10005." },
  { ref: "fox-deadpool-2-altered", claim: "Earth-41633 / separate reality", reason: "Fan-community number; sources disagree on whether Deadpool 2's change branches or overwrites the timeline." },
  { ref: "new-mutants", claim: "Revised-timeline placement", reason: "Only loosely tied to the Fox X-Men setting and its year is never stated." },
);

write("data/universes.json", universes);
write("data/sources.json", sources);
write("data/history.json", history);
write("data/review.json", review);
console.log(`universes: ${universes.length}; projects reassigned: ${seq - 6}; history entries: ${seq}`);
