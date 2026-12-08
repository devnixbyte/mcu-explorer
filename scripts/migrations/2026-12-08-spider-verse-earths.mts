/**
 * One-off migration (8 December 2026): the Earths named in the Spider-Verse films.
 *
 * The animated films visit or name many Earths besides Miles Morales's Earth-1610. They are listed
 * on the Earths page (data/spider-verse-earths.json) rather than as universes: they are worlds the
 * films pass through, not continuities with their own projects.
 *
 * Only numbers that Wikipedia's articles on the films tie to the films are included, each with the
 * article that states it. The films themselves were not inspected, so every entry is
 * "corroborated". Comics-only numbers for characters the films leave unnumbered (Spider-Man Noir,
 * Peni Parker, Spider-Ham) are left out.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-08-spider-verse-earths.mts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-08T18:00:00Z";
const CHECKED = "2026-12-08";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("svearth1208-")) || existsSync(`${root}data/spider-verse-earths.json`)) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `svearth1208-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

// ---- Sources
const sources: Any[] = read("data/sources.json");
const NEW_SOURCES = [
  { id: "wiki-atsv", label: "Wikipedia — Spider-Man: Across the Spider-Verse", url: "https://en.wikipedia.org/wiki/Spider-Man:_Across_the_Spider-Verse", kind: "reference", checked: CHECKED },
  { id: "wiki-itsv", label: "Wikipedia — Spider-Man: Into the Spider-Verse", url: "https://en.wikipedia.org/wiki/Spider-Man:_Into_the_Spider-Verse", kind: "reference", checked: CHECKED },
];
for (const s of NEW_SOURCES) if (!sources.some((x) => x.id === s.id)) sources.push(s);
write("data/sources.json", sources);

// ---- Earths, in the order the films introduce them
const ITSV = "into-the-spider-verse";
const ATSV = "across-the-spider-verse";
const BTSV = "beyond-the-spider-verse";
const earths = [
  { number: "Earth-1610", world: null, who: "Miles Morales / Spider-Man", films: [ITSV, ATSV, BTSV], note: "Miles's home; its Peter Parker was killed by the Kingpin.", source: "wiki-atsv" },
  { number: "Earth-616B", world: null, who: "Peter B. Parker / Spider-Man", films: [ITSV, ATSV, BTSV], note: "Miles's mentor, an older Spider-Man, now married to Mary Jane with a daughter, Mayday.", source: "wiki-atsv" },
  { number: "Earth-67", world: null, who: "The Spider-Man of the 1967 cartoon", films: [ITSV], note: "The post-credits scene: Miguel O'Hara visits and argues with its Spider-Man.", source: "wiki-itsv" },
  { number: "Earth-65", world: null, who: "Gwen Stacy / Spider-Woman", films: [ATSV, BTSV], note: "Gwen is a wanted fugitive here after her Peter Parker died as the Lizard. Drawn like impressionistic watercolour.", source: "wiki-atsv" },
  { number: "Earth-50101", world: "Mumbattan", who: "Pavitr Prabhakar / Spider-Man India", films: [ATSV], note: "A blend of Mumbai and Manhattan, the first alternate Earth Miles and Gwen visit together.", source: "wiki-atsv" },
  { number: "Earth-138", world: null, who: "Hobie Brown / Spider-Punk", films: [ATSV, BTSV], note: "A punk-rock Spider-Man who fights with his guitar.", source: "wiki-atsv" },
  { number: "Earth-928", world: "Nueva York", who: "Miguel O'Hara / Spider-Man 2099", films: [ATSV, BTSV], note: "Set in 2099; home of the Spider-Society that Miguel leads.", source: "wiki-atsv" },
  { number: "Earth-332", world: null, who: "Jessica Drew / Spider-Woman", films: [ATSV], note: "Miguel's right hand, who rides a motorcycle.", source: "wiki-atsv" },
  { number: "Earth-22191", world: null, who: "Margo Kess / Spider-Byte", films: [ATSV], note: "Margo operates a virtual avatar from her home reality.", source: "wiki-atsv" },
  { number: "Earth-13122", world: null, who: "Lego Spider-Man", films: [ATSV], note: "A world made entirely of Lego.", source: "wiki-atsv" },
  { number: "Earth-688", world: null, who: "Mrs. Chen", films: [ATSV], note: "The store owner from Sony's Spider-Man Universe, which the film identifies as Earth-688.", source: "wiki-atsv" },
  { number: "Earth-199999", world: null, who: "The MCU's Peter Parker and Doctor Strange", films: [ATSV], note: "Only mentioned: Miguel complains about \"that little nerd back on Earth-199999\".", source: "wiki-atsv" },
  { number: "Earth-42", world: null, who: "Miles G. Morales / The Prowler", films: [ATSV, BTSV], note: "Where the spider that bit Miles came from. With no Spider-Man, Aaron Davis is alive and Miles's father is dead. Beyond the Spider-Verse is largely set here.", source: "wiki-atsv" },
].map((e) => ({ ...e, verification: "corroborated" as const, checked: CHECKED }));

write("data/spider-verse-earths.json", { note: "Earths named in the Spider-Verse films, per Wikipedia's articles on the films (the films were not inspected).", earths });
for (const e of earths)
  log({ kind: "added", entity: "universe", ref: "spider-verse", field: "earths", next: `${e.number}${e.world ? ` (${e.world})` : ""}: ${e.who}`, source: e.source, note: e.note });

write("data/history.json", history);
console.log(`added ${earths.length} Spider-Verse Earths, ${n} history entries`);
