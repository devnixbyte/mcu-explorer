/**
 * One-off migration (23 November 2026): the two pre-MCU live-action Spider-Man continuities.
 *
 *  - Raimi (Tobey Maguire) and Webb (Andrew Garfield) stay two separate universe records, now
 *    grouped under "Live-action Spider-Man multiverse" (an organisational grouping, not an Earth).
 *  - Their Earth numbers, Earth-96283 and Earth-120703, become their designations as *published
 *    reference* numbers: the Marvel Database files Earth-96283 under "reality numbers stated in
 *    handbooks" and describes Earth-120703 as an official reality number, but the publications are
 *    not named and could not be inspected, so both are marked "reported". Neither number is said
 *    in the films.
 *  - Their crossover into Earth-616 in Spider-Man: No Way Home is recorded as lineage (a crossover;
 *    the universes stay separate). The film record is not duplicated.
 *  - Continuity-specific character records for each film series (no merging across universes),
 *    with a shared `identity` so the versions of one character can be browsed together.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-11-23-live-action-spider-man.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const universes: Any[] = read("data/universes.json");
if (universes.some((u) => u.id === "live-action-spider-man")) {
  console.error("Migration already applied (live-action-spider-man exists).");
  process.exit(1);
}
const AT = "2026-11-23T17:00:00Z";
const TODAY = "2026-11-23";

// ---------------------------------------------------------------- sources
const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string, extra: Any = {}) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY, ...extra });
};
S("fandom-earth-96283", "Marvel Database (Fandom) — Earth-96283", "https://marvel.fandom.com/wiki/Earth-96283", "reference", { publisher: "Marvel Database (Fandom)" });
S("fandom-earth-120703", "Marvel Database (Fandom) — Earth-120703", "https://marvel.fandom.com/wiki/Earth-120703", "reference", { publisher: "Marvel Database (Fandom)" });
S("wikidata-earth-120703", "Wikidata — Earth-120703", "https://www.wikidata.org/wiki/Q69921417", "reference", { publisher: "Wikidata" });
S("wiki-raimi-trilogy", "Wikipedia — Spider-Man trilogy (Sam Raimi)", "https://en.wikipedia.org/wiki/Spider-Man_trilogy", "reference");
S("wiki-amazing-spider-man-series", "Wikipedia — The Amazing Spider-Man (film series)", "https://en.wikipedia.org/wiki/The_Amazing_Spider-Man_(film_series)", "reference");
S("wiki-no-way-home", "Wikipedia — Spider-Man: No Way Home", "https://en.wikipedia.org/wiki/Spider-Man:_No_Way_Home", "reference");

// ---------------------------------------------------------------- universes
const raimi = universes.find((u) => u.id === "raimi")!;
const webb = universes.find((u) => u.id === "webb")!;
const NOTE =
  "Not stated in the films: No Way Home's script calls the worlds the “Raimi-verse” and “Webb-verse”, and the MCU's multiverse listings leave them unnumbered. The number is a published reference designation.";
const designation = (number: string, source: string, evidence: string[], first: string) => ({
  number,
  type: "published",
  appearsIn: `Marvel's reference numbering for the ${first} films, as recorded by the Marvel Database; the specific publication is not named in the sources we could reach.`,
  date: null,
  source,
  evidence,
  verification: "reported",
  note: NOTE,
});
Object.assign(raimi, {
  name: "Raimi Spider-Man Universe",
  tagline: "Tobey Maguire's Peter Parker",
  description:
    "The world of Sam Raimi's Spider-Man trilogy (2002–2007), with Tobey Maguire as Peter Parker. A live-action Spider-Man continuity of its own; its Peter Parker and several villains cross into Earth-616 in Spider-Man: No Way Home.",
  group: "live-action-spider-man",
  lineage: [
    {
      relation: "crossover",
      universe: "earth-616",
      at: "no-way-home",
      note: "Doctor Strange's spell draws this universe's Peter Parker, Green Goblin, Doctor Octopus and Sandman into Earth-616; they return home at the end, and the universes stay separate.",
      confidence: "officially-confirmed",
      source: "on-screen",
      evidence: ["wiki-no-way-home"],
    },
  ],
});
raimi.earth = {
  ...raimi.earth,
  primary: designation("Earth-96283", "fandom-earth-96283", ["thedirect-spider-universes"], "Sam Raimi Spider-Man"),
  alternates: [],
  continuityType: "film",
  lastVerified: TODAY,
  note: "Earth-96283 is filed by the Marvel Database under reality numbers stated in Marvel handbooks; the handbook could not be identified or inspected.",
};
Object.assign(webb, {
  name: "Webb Spider-Man Universe",
  tagline: "Andrew Garfield's Peter Parker",
  description:
    "The world of Marc Webb's The Amazing Spider-Man films (2012–2014), with Andrew Garfield as Peter Parker. A live-action Spider-Man continuity of its own; its Peter Parker, Electro and the Lizard cross into Earth-616 in Spider-Man: No Way Home.",
  group: "live-action-spider-man",
  lineage: [
    {
      relation: "crossover",
      universe: "earth-616",
      at: "no-way-home",
      note: "Doctor Strange's spell draws this universe's Peter Parker, Electro and the Lizard into Earth-616; they return home at the end, and the universes stay separate.",
      confidence: "officially-confirmed",
      source: "on-screen",
      evidence: ["wiki-no-way-home"],
    },
  ],
});
webb.earth = {
  ...webb.earth,
  primary: designation("Earth-120703", "fandom-earth-120703", ["wikidata-earth-120703", "thedirect-spider-universes"], "Amazing Spider-Man"),
  alternates: [],
  continuityType: "film",
  lastVerified: TODAY,
  note: "The Marvel Database describes Earth-120703 as an official reality number (it replaced the fan label Earth-TRN013) without naming the publication; it could not be inspected.",
};
const franchise = {
  id: "live-action-spider-man",
  name: "Live-action Spider-Man multiverse",
  tagline: "Franchise grouping, not an Earth",
  color: "#f472b6",
  kind: "legacy",
  description:
    "The two pre-MCU live-action Spider-Man continuities, Sam Raimi's and Marc Webb's. Each is its own universe; both meet Earth-616's Spider-Man in No Way Home.",
  role: "franchise",
  group: null,
  lineage: [],
  earth: {
    primary: null,
    alternates: [],
    continuityType: "grouping",
    firstAppearance: null,
    lastVerified: TODAY,
    note: "An organisational franchise grouping of two universes; it is not a universe and has no Earth designation.",
  },
};
universes.splice(universes.indexOf(raimi), 0, franchise);

// ---------------------------------------------------------------- characters
const characters: Any[] = read("data/characters.json");
const peter = characters.find((c) => c.id === "peter-parker")!;
const peterRaimi = characters.find((c) => c.id === "peter-parker-raimi")!;
const peterWebb = characters.find((c) => c.id === "peter-parker-webb")!;
peter.identity = peterRaimi.identity = peterWebb.identity = "peter-parker";
characters.find((c) => c.id === "eddie-brock")!.identity = "eddie-brock";
peterRaimi.bio = "The Spider-Man of Sam Raimi's trilogy (Earth-96283), played by Tobey Maguire. Years later he is pulled into Earth-616 and helps its Peter Parker.";
peterWebb.bio = "The Spider-Man of The Amazing Spider-Man films (Earth-120703), played by Andrew Garfield. He is pulled into Earth-616 and helps its Peter Parker.";
for (const p of [peterRaimi, peterWebb]) {
  const other = p === peterRaimi ? "peter-parker-webb" : "peter-parker-raimi";
  if (!p.relationships.some(([id]: string[]) => id === other)) p.relationships.push([other, "Counterpart"]);
}
if (!peter.relationships.some(([id]: string[]) => id === "peter-parker-raimi")) peter.relationships.push(["peter-parker-raimi", "Counterpart"], ["peter-parker-webb", "Counterpart"]);

const SM = ["spider-man-2002", "spider-man-2", "spider-man-3"];
const ASM = ["amazing-spider-man", "amazing-spider-man-2"];
const C = (c: Any): Any => ({ relationships: [], arcs: [], upcoming: [], ...c });
const added = [
  // Raimi universe (Earth-96283)
  C({ id: "mary-jane-watson-raimi", identity: "mary-jane-watson", name: "Mary Jane Watson (Raimi universe)", alias: "", actors: ["Kirsten Dunst"], universe: "raimi", appearances: SM, relationships: [["peter-parker-raimi", "Love interest"]], status: "Alive", bio: "Peter's neighbour and great love in the Raimi trilogy." }),
  C({ id: "harry-osborn-raimi", identity: "harry-osborn", name: "Harry Osborn (Raimi universe)", alias: "New Goblin", actors: ["James Franco"], universe: "raimi", appearances: SM, relationships: [["peter-parker-raimi", "Best friend"], ["norman-osborn-raimi", "Son"]], status: "Deceased", bio: "Peter's best friend, who blames Spider-Man for his father's death before taking up the Goblin mantle." }),
  C({ id: "norman-osborn-raimi", identity: "norman-osborn", name: "Norman Osborn (Raimi universe)", alias: "Green Goblin", actors: ["Willem Dafoe"], universe: "raimi", appearances: [...SM, "no-way-home"], relationships: [["harry-osborn-raimi", "Father"], ["peter-parker-raimi", "Enemy"]], status: "Returned home", bio: "Oscorp's founder, driven mad by the performance enhancer; pulled into Earth-616 in No Way Home." }),
  C({ id: "otto-octavius-raimi", identity: "otto-octavius", name: "Otto Octavius (Raimi universe)", alias: "Doctor Octopus", actors: ["Alfred Molina"], universe: "raimi", appearances: ["spider-man-2", "no-way-home"], relationships: [["peter-parker-raimi", "Mentor turned enemy"]], status: "Returned home", bio: "A fusion scientist fused to his own mechanical arms; pulled into Earth-616 in No Way Home." }),
  C({ id: "flint-marko-raimi", identity: "flint-marko", name: "Flint Marko (Raimi universe)", alias: "Sandman", actors: ["Thomas Haden Church"], universe: "raimi", appearances: ["spider-man-3", "no-way-home"], relationships: [["peter-parker-raimi", "Enemy"]], status: "Returned home", bio: "An escaped convict turned to sand; pulled into Earth-616 in No Way Home." }),
  C({ id: "eddie-brock-raimi", identity: "eddie-brock", name: "Eddie Brock (Raimi universe)", alias: "Venom", actors: ["Topher Grace"], universe: "raimi", appearances: ["spider-man-3"], relationships: [["peter-parker-raimi", "Rival"]], status: "Deceased", bio: "A rival photographer at the Daily Bugle who bonds with the symbiote. Not the Eddie Brock of Sony's Spider-Man Universe." }),
  C({ id: "curt-connors-raimi", identity: "curt-connors", name: "Curt Connors (Raimi universe)", alias: "", actors: ["Dylan Baker"], universe: "raimi", appearances: ["spider-man-2", "spider-man-3"], relationships: [["peter-parker-raimi", "Teacher"]], status: "Alive", bio: "Peter's physics professor at Columbia University." }),
  C({ id: "j-jonah-jameson-raimi", identity: "j-jonah-jameson", name: "J. Jonah Jameson (Raimi universe)", alias: "", actors: ["J. K. Simmons"], universe: "raimi", appearances: SM, relationships: [["peter-parker-raimi", "Employer"]], status: "Alive", bio: "The Daily Bugle's editor-in-chief and Spider-Man's loudest critic." }),
  C({ id: "may-parker-raimi", identity: "may-parker", name: "May Parker (Raimi universe)", alias: "Aunt May", actors: ["Rosemary Harris"], universe: "raimi", appearances: SM, relationships: [["peter-parker-raimi", "Aunt"], ["ben-parker-raimi", "Wife"]], status: "Alive", bio: "Peter's aunt, who raises him." }),
  C({ id: "ben-parker-raimi", identity: "ben-parker", name: "Ben Parker (Raimi universe)", alias: "Uncle Ben", actors: ["Cliff Robertson"], universe: "raimi", appearances: SM, relationships: [["peter-parker-raimi", "Uncle"], ["may-parker-raimi", "Husband"]], status: "Deceased", bio: "Peter's uncle, whose death shapes him; seen in flashbacks in the sequels." }),
  // Webb universe (Earth-120703)
  C({ id: "gwen-stacy-webb", identity: "gwen-stacy", name: "Gwen Stacy (Webb universe)", alias: "", actors: ["Emma Stone"], universe: "webb", appearances: ASM, relationships: [["peter-parker-webb", "Love interest"], ["george-stacy-webb", "Daughter"]], status: "Deceased", bio: "Peter's girlfriend and an Oscorp intern." }),
  C({ id: "harry-osborn-webb", identity: "harry-osborn", name: "Harry Osborn (Webb universe)", alias: "Green Goblin", actors: ["Dane DeHaan"], universe: "webb", appearances: ["amazing-spider-man-2"], relationships: [["peter-parker-webb", "Childhood friend"]], status: "Imprisoned", bio: "Peter's childhood friend, who becomes the Green Goblin." }),
  C({ id: "max-dillon-webb", identity: "max-dillon", name: "Max Dillon (Webb universe)", alias: "Electro", actors: ["Jamie Foxx"], universe: "webb", appearances: ["amazing-spider-man-2", "no-way-home"], relationships: [["peter-parker-webb", "Enemy"]], status: "Returned home", bio: "An Oscorp electrician turned into a being of electricity; pulled into Earth-616 in No Way Home." }),
  C({ id: "curt-connors-webb", identity: "curt-connors", name: "Curt Connors (Webb universe)", alias: "Lizard", actors: ["Rhys Ifans"], universe: "webb", appearances: ["amazing-spider-man", "no-way-home"], relationships: [["peter-parker-webb", "Enemy"], ["richard-parker-webb", "Colleague"]], status: "Returned home", bio: "Richard Parker's former partner, who becomes the Lizard; pulled into Earth-616 in No Way Home." }),
  C({ id: "aleksei-sytsevich-webb", identity: "aleksei-sytsevich", name: "Aleksei Sytsevich (Webb universe)", alias: "Rhino", actors: ["Paul Giamatti"], universe: "webb", appearances: ["amazing-spider-man-2"], relationships: [["peter-parker-webb", "Enemy"]], status: "Unknown", bio: "A Russian mobster who returns in an armoured Rhino suit." }),
  C({ id: "richard-parker-webb", identity: "richard-parker", name: "Richard Parker (Webb universe)", alias: "", actors: ["Campbell Scott"], universe: "webb", appearances: ASM, relationships: [["peter-parker-webb", "Father"]], status: "Deceased", bio: "Peter's father, an Oscorp scientist whose research is central to both films." }),
  C({ id: "george-stacy-webb", identity: "george-stacy", name: "George Stacy (Webb universe)", alias: "Captain Stacy", actors: ["Denis Leary"], universe: "webb", appearances: ASM, relationships: [["gwen-stacy-webb", "Father"]], status: "Deceased", bio: "Gwen's father, an NYPD captain; appears to Peter in visions in the sequel." }),
  C({ id: "may-parker-webb", identity: "may-parker", name: "May Parker (Webb universe)", alias: "Aunt May", actors: ["Sally Field"], universe: "webb", appearances: ASM, relationships: [["peter-parker-webb", "Aunt"], ["ben-parker-webb", "Wife"]], status: "Alive", bio: "Peter's aunt, who raises him." }),
  C({ id: "ben-parker-webb", identity: "ben-parker", name: "Ben Parker (Webb universe)", alias: "Uncle Ben", actors: ["Martin Sheen"], universe: "webb", appearances: ["amazing-spider-man"], relationships: [["peter-parker-webb", "Uncle"], ["may-parker-webb", "Husband"]], status: "Deceased", bio: "Peter's uncle, killed by a thief Peter let go." }),
];
for (const c of added) if (characters.some((x) => x.id === c.id)) throw new Error(`character ${c.id} already exists`);
// Each Peter's own relationships list his universe's supporting cast.
for (const c of added) {
  const p = c.universe === "raimi" ? peterRaimi : peterWebb;
  const rel = c.relationships.find(([id]: string[]) => id === p.id)?.[1];
  if (rel && !p.relationships.some(([id]: string[]) => id === c.id)) p.relationships.push([c.id, rel]);
}
characters.push(...added);

// ---------------------------------------------------------------- history
const history: Any[] = read("data/history.json");
let seq = 0;
const log = (e: Any) => history.push({ id: `spider-${String(++seq).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });
log({ kind: "added", entity: "universe", ref: franchise.id, next: franchise.name, source: "wiki-mcu-multiverse", note: franchise.description });
log({ kind: "changed", entity: "universe", ref: "raimi", field: "earth.primary", previous: null, next: "Earth-96283", source: "fandom-earth-96283", note: "Published reference designation, reported (publication not identified); not stated on screen." });
log({ kind: "changed", entity: "universe", ref: "webb", field: "earth.primary", previous: null, next: "Earth-120703", source: "fandom-earth-120703", note: "Published reference designation, reported (publication not identified); not stated on screen." });
for (const c of added) log({ kind: "added", entity: "character", ref: c.id, next: c.name, source: c.universe === "raimi" ? "wiki-raimi-trilogy" : "wiki-amazing-spider-man-series" });

const review: Any = read("data/review.json");
review.unverified = review.unverified.filter((r: Any) => !(["raimi", "webb"].includes(r.ref) && /^Earth-/.test(r.claim)));
review.unverified.push(
  { ref: "raimi", claim: "Earth-96283 publication", reason: "Recorded as a published reference designation; the Marvel Database's source handbook could not be identified (marvel.fandom.com refused automated access)." },
  { ref: "webb", claim: "Earth-120703 publication", reason: "Recorded as a published reference designation; the publication that made it official is not named in the sources reached." },
);

write("data/universes.json", universes);
write("data/characters.json", characters);
write("data/sources.json", sources);
write("data/history.json", history);
write("data/review.json", review);
console.log(`universes: ${universes.length}; characters added: ${added.length}; history entries: ${seq}`);
