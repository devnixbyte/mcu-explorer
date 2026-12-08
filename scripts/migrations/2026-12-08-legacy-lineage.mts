/**
 * One-off migration (8 December 2026): Legacy & Lineage, the family-tree data.
 *
 * Creates data/lineage.json: the people, families and family relationships shown in the screen
 * continuities this site covers. Rules:
 *  - People who already have a character record link to it (`character`); nobody is duplicated.
 *    Family members without a record get a lineage-only entry (name, actor for the portrait).
 *  - Each family belongs to one universe, and every relationship joins two people of that universe:
 *    continuities are never mixed (the validator enforces it).
 *  - Every relationship names the project that shows it ("on-screen"). Nothing is inferred to fill
 *    a branch: unnamed or unshown relatives are left out (e.g. Hela's mother, the MCU's Ben Parker).
 *  - Comics (Earth-616 and other comic realities) are not included yet: this site covers films and
 *    series. Characters who exist only in the comics (Valeria Richards, Rachel Summers, Hope
 *    Summers) are therefore absent.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-08-legacy-lineage.mts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-08T21:00:00Z";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("lineage1208-")) || existsSync(`${root}data/lineage.json`)) {
  console.error("Migration already applied.");
  process.exit(1);
}

type Person = { id: string; character?: string; identity?: string; name?: string; alias?: string; actor?: string; universe: string; died?: string; note?: string };
type Rel = { from: string; to: string; type: string; descent?: boolean; label?: string; confidence?: string; project: string; note?: string };

const people: Person[] = [];
const relations: Rel[] = [];
const families: Any[] = [];
const P = (p: Person) => people.push(p);
const R = (from: string, to: string, type: string, project: string, extra: Partial<Rel> = {}) =>
  relations.push({ from, to, type, project, confidence: "confirmed", ...extra });
const parents = (a: string, b: string | null, kids: string[], project: string, extra: Partial<Rel> = {}) =>
  kids.forEach((k) => {
    R(a, k, "parent", project, extra);
    if (b) R(b, k, "parent", project, extra);
  });

// ---------------- MCU (Earth-616, the Sacred Timeline) ----------------
const M = "earth-616";

// Stark
P({ id: "howard-stark", name: "Howard Stark", actor: "John Slattery", universe: M, died: "civil-war", note: "Killed with Maria on 16 December 1991." });
P({ id: "maria-stark", name: "Maria Stark", actor: "Hope Davis", universe: M, died: "civil-war" });
P({ id: "tony-stark", character: "tony-stark", universe: M, died: "endgame" });
P({ id: "pepper-potts", character: "pepper-potts", universe: M });
P({ id: "morgan-stark", name: "Morgan Stark", actor: "Lexi Rabe", universe: M });
R("howard-stark", "maria-stark", "spouse", "civil-war");
R("howard-stark", "tony-stark", "parent", "iron-man");
R("maria-stark", "tony-stark", "parent", "civil-war");
R("tony-stark", "pepper-potts", "spouse", "endgame");
parents("tony-stark", "pepper-potts", ["morgan-stark"], "endgame");
families.push({ id: "stark", name: "The Stark Family", universe: M, featured: true, focus: "tony-stark", tagline: "Three generations of genius, from Stark Industries to Morgan.", members: ["howard-stark", "maria-stark", "tony-stark", "pepper-potts", "morgan-stark"] });

// Asgard
P({ id: "bor", name: "Bor", actor: "Tony Curran", universe: M, note: "Odin's father, who fought the Dark Elves." });
P({ id: "odin", name: "Odin", alias: "Allfather", actor: "Anthony Hopkins", universe: M, died: "thor-ragnarok" });
P({ id: "frigga", name: "Frigga", actor: "Rene Russo", universe: M, died: "thor-dark-world" });
P({ id: "hela", name: "Hela", alias: "Goddess of Death", actor: "Cate Blanchett", universe: M, note: "Odin's firstborn; her mother is not identified on screen." });
P({ id: "thor", character: "thor", universe: M });
P({ id: "loki", character: "loki", universe: M, note: "A Frost Giant, adopted by Odin and Frigga as a baby." });
P({ id: "laufey", name: "Laufey", alias: "King of the Frost Giants", actor: "Colm Feore", universe: M, died: "thor" });
P({ id: "gorr", name: "Gorr", alias: "the God Butcher", actor: "Christian Bale", universe: M, died: "love-and-thunder" });
P({ id: "love", name: "Love", actor: "India Rose Hemsworth", universe: M, note: "Gorr's daughter, revived by Eternity and raised by Thor." });
R("bor", "odin", "parent", "thor-dark-world");
R("odin", "frigga", "spouse", "thor");
parents("odin", "frigga", ["thor"], "thor");
R("odin", "hela", "parent", "thor-ragnarok");
R("hela", "thor", "sibling", "thor-ragnarok", { label: "Older sister" });
R("laufey", "loki", "parent", "thor");
R("odin", "loki", "adoptive", "thor", { label: "Adoptive father" });
R("frigga", "loki", "adoptive", "thor", { label: "Adoptive mother" });
R("gorr", "love", "parent", "love-and-thunder");
R("thor", "love", "adoptive", "love-and-thunder", { label: "Adoptive father" });
families.push({ id: "asgard", name: "The Asgardian Royal Family", universe: M, featured: true, focus: "thor", tagline: "The House of Odin: kings, gods of death and a Frost Giant prince.", members: ["bor", "odin", "frigga", "hela", "thor", "loki", "laufey", "gorr", "love"] });

// Maximoff
P({ id: "wanda-maximoff", character: "wanda-maximoff", universe: M });
P({ id: "pietro-maximoff", name: "Pietro Maximoff", alias: "Quicksilver", actor: "Aaron Taylor-Johnson", universe: M, died: "age-of-ultron" });
P({ id: "vision", character: "vision", universe: M });
P({ id: "billy-maximoff", character: "billy-maximoff", universe: M, note: "Created in the Westview Hex; his soul later lives on as William Kaplan (Agatha All Along)." });
P({ id: "tommy-maximoff", character: "tommy-maximoff", universe: M });
R("wanda-maximoff", "pietro-maximoff", "sibling", "age-of-ultron", { label: "Twin brother" });
R("wanda-maximoff", "vision", "partner", "wandavision", { label: "Partner (married within the Hex)" });
parents("wanda-maximoff", "vision", ["billy-maximoff", "tommy-maximoff"], "wandavision");
R("billy-maximoff", "tommy-maximoff", "sibling", "wandavision", { label: "Twin brother" });
families.push({ id: "maximoff", name: "The Maximoff Family", universe: M, featured: true, focus: "wanda-maximoff", tagline: "Sokovian twins, a synthezoid and the sons born of chaos magic.", members: ["wanda-maximoff", "pietro-maximoff", "vision", "billy-maximoff", "tommy-maximoff"] });

// Wakanda
P({ id: "tchaka", name: "T'Chaka", actor: "John Kani", universe: M, died: "civil-war" });
P({ id: "ramonda", name: "Ramonda", actor: "Angela Bassett", universe: M, died: "wakanda-forever" });
P({ id: "tchalla", character: "tchalla", universe: M, note: "Dies of an illness before Wakanda Forever." });
P({ id: "shuri", character: "shuri", universe: M });
P({ id: "njobu", name: "N'Jobu", actor: "Sterling K. Brown", universe: M, died: "black-panther" });
P({ id: "killmonger", name: "Erik \"Killmonger\" Stevens", alias: "N'Jadaka", actor: "Michael B. Jordan", universe: M, died: "black-panther" });
P({ id: "nakia", name: "Nakia", actor: "Lupita Nyong'o", universe: M });
P({ id: "toussaint", name: "Toussaint", alias: "Prince T'Challa", actor: "Divine Love Konadu-Sun", universe: M });
R("tchaka", "ramonda", "spouse", "black-panther");
parents("tchaka", "ramonda", ["tchalla", "shuri"], "black-panther");
R("tchaka", "njobu", "sibling", "black-panther", { label: "Brother" });
R("njobu", "killmonger", "parent", "black-panther");
R("tchalla", "nakia", "partner", "wakanda-forever");
parents("tchalla", "nakia", ["toussaint"], "wakanda-forever");
families.push({ id: "wakanda", name: "The Royal Family of Wakanda", universe: M, featured: true, focus: "tchalla", tagline: "The Golden City's royal line, and the cousin raised in Oakland.", members: ["tchaka", "ramonda", "njobu", "tchalla", "shuri", "killmonger", "nakia", "toussaint"] });

// Pym, van Dyne and Lang
P({ id: "hank-pym", name: "Hank Pym", alias: "Ant-Man (original)", actor: "Michael Douglas", universe: M });
P({ id: "janet-van-dyne", name: "Janet van Dyne", alias: "The Wasp (original)", actor: "Michelle Pfeiffer", universe: M });
P({ id: "hope-van-dyne", character: "hope-van-dyne", universe: M });
P({ id: "scott-lang", character: "scott-lang", universe: M });
P({ id: "maggie-lang", name: "Maggie Lang", actor: "Judy Greer", universe: M });
P({ id: "cassie-lang", character: "cassie-lang", universe: M });
R("hank-pym", "janet-van-dyne", "spouse", "ant-man");
parents("hank-pym", "janet-van-dyne", ["hope-van-dyne"], "ant-man");
R("scott-lang", "maggie-lang", "spouse", "ant-man", { label: "Former wife" });
parents("scott-lang", "maggie-lang", ["cassie-lang"], "ant-man");
R("scott-lang", "hope-van-dyne", "partner", "ant-man-and-the-wasp");
families.push({ id: "pym-lang", name: "The Pym, van Dyne and Lang Families", universe: M, featured: false, focus: "hope-van-dyne", tagline: "Two generations of Ant-Men and Wasps.", members: ["hank-pym", "janet-van-dyne", "hope-van-dyne", "scott-lang", "maggie-lang", "cassie-lang"] });

// Quill and Thanos
P({ id: "ego", name: "Ego", alias: "the Living Planet", actor: "Kurt Russell", universe: M, died: "guardians-vol-2" });
P({ id: "meredith-quill", name: "Meredith Quill", actor: "Laura Haddock", universe: M, died: "guardians-of-the-galaxy" });
P({ id: "peter-quill", character: "peter-quill", universe: M });
P({ id: "yondu", name: "Yondu Udonta", actor: "Michael Rooker", universe: M, died: "guardians-vol-2" });
P({ id: "thanos", character: "thanos", universe: M, died: "endgame" });
P({ id: "gamora", character: "gamora", universe: M, note: "The Gamora who loved Quill died on Vormir; a 2014 variant survives." });
P({ id: "nebula", character: "nebula", universe: M });
parents("ego", "meredith-quill", ["peter-quill"], "guardians-vol-2");
R("yondu", "peter-quill", "adoptive", "guardians-vol-2", { label: "Raised him (\"He may have been your father, but he wasn't your daddy\")" });
R("thanos", "gamora", "adoptive", "guardians-of-the-galaxy", { label: "Adoptive father" });
R("thanos", "nebula", "adoptive", "guardians-of-the-galaxy", { label: "Adoptive father" });
R("peter-quill", "gamora", "partner", "infinity-war");
families.push({ id: "quill-thanos", name: "The Quills and the Children of Thanos", universe: M, featured: false, focus: "peter-quill", tagline: "A Celestial's son, a Ravager's foster child and Thanos's adopted daughters.", members: ["ego", "meredith-quill", "yondu", "peter-quill", "thanos", "gamora", "nebula"] });

// Xu
P({ id: "wenwu", name: "Xu Wenwu", alias: "the Mandarin", actor: "Tony Leung Chiu-wai", universe: M, died: "shang-chi" });
P({ id: "ying-li", name: "Ying Li", actor: "Fala Chen", universe: M, died: "shang-chi" });
P({ id: "shang-chi", character: "shang-chi", universe: M });
P({ id: "xialing", name: "Xu Xialing", actor: "Meng'er Zhang", universe: M });
P({ id: "ying-nan", name: "Ying Nan", actor: "Michelle Yeoh", universe: M });
R("wenwu", "ying-li", "spouse", "shang-chi");
parents("wenwu", "ying-li", ["shang-chi", "xialing"], "shang-chi");
R("ying-li", "ying-nan", "sibling", "shang-chi", { label: "Sister" });
families.push({ id: "xu", name: "The Xu Family", universe: M, featured: false, focus: "shang-chi", tagline: "The Ten Rings and the guardians of Ta Lo.", members: ["wenwu", "ying-li", "ying-nan", "shang-chi", "xialing"] });

// Khan
P({ id: "aisha", name: "Aisha", actor: "Mehwish Hayat", universe: M, died: "ms-marvel", note: "A Clandestine, killed in 1942." });
P({ id: "hasan", name: "Hasan", actor: "Fawad Khan", universe: M });
P({ id: "sana-ali", name: "Sana Ali", actor: "Samina Ahmad", universe: M });
P({ id: "muneeba-khan", name: "Muneeba Khan", actor: "Zenobia Shroff", universe: M });
P({ id: "yusuf-khan", name: "Yusuf Khan", actor: "Mohan Kapur", universe: M });
P({ id: "kamala-khan", character: "kamala-khan", universe: M });
P({ id: "aamir-khan", name: "Aamir Khan", actor: "Saagar Shaikh", universe: M });
P({ id: "tyesha-hillman", name: "Tyesha Hillman", actor: "Travina Springer", universe: M });
R("aisha", "hasan", "spouse", "ms-marvel");
parents("aisha", "hasan", ["sana-ali"], "ms-marvel");
R("sana-ali", "muneeba-khan", "parent", "ms-marvel");
R("yusuf-khan", "muneeba-khan", "spouse", "ms-marvel");
parents("yusuf-khan", "muneeba-khan", ["kamala-khan", "aamir-khan"], "ms-marvel");
R("aamir-khan", "tyesha-hillman", "spouse", "ms-marvel");
families.push({ id: "khan", name: "The Khan Family", universe: M, featured: true, focus: "kamala-khan", tagline: "Four generations, from Aisha's bangle to Ms. Marvel.", members: ["aisha", "hasan", "sana-ali", "muneeba-khan", "yusuf-khan", "kamala-khan", "aamir-khan", "tyesha-hillman"] });

// Barton
P({ id: "clint-barton", character: "clint-barton", universe: M });
P({ id: "laura-barton", name: "Laura Barton", actor: "Linda Cardellini", universe: M });
P({ id: "lila-barton", name: "Lila Barton", actor: "Ava Russo", universe: M });
P({ id: "cooper-barton", name: "Cooper Barton", actor: "Ben Sakamoto", universe: M });
P({ id: "nathaniel-barton", name: "Nathaniel Barton", actor: "Cade Woodward", universe: M });
R("clint-barton", "laura-barton", "spouse", "age-of-ultron");
parents("clint-barton", "laura-barton", ["cooper-barton", "lila-barton", "nathaniel-barton"], "age-of-ultron");
families.push({ id: "barton", name: "The Barton Family", universe: M, featured: false, focus: "clint-barton", tagline: "The farm Hawkeye kept secret from the world.", members: ["clint-barton", "laura-barton", "cooper-barton", "lila-barton", "nathaniel-barton"] });

// Red Room
P({ id: "alexei-shostakov", character: "alexei-shostakov", universe: M });
P({ id: "melina-vostokoff", name: "Melina Vostokoff", actor: "Rachel Weisz", universe: M });
P({ id: "natasha-romanoff", character: "natasha-romanoff", universe: M, died: "endgame" });
P({ id: "yelena-belova", character: "yelena-belova", universe: M });
R("alexei-shostakov", "natasha-romanoff", "adoptive", "black-widow", { label: "Posed as her father (Ohio, 1995)" });
R("melina-vostokoff", "natasha-romanoff", "adoptive", "black-widow", { label: "Posed as her mother (Ohio, 1995)" });
R("alexei-shostakov", "yelena-belova", "adoptive", "black-widow", { label: "Posed as her father; she calls him Dad" });
R("melina-vostokoff", "yelena-belova", "adoptive", "black-widow", { label: "Posed as her mother" });
R("natasha-romanoff", "yelena-belova", "sibling", "black-widow", { label: "Sister (not by blood)" });
families.push({ id: "red-room", name: "The Red Room Family", universe: M, featured: false, focus: "yelena-belova", tagline: "A fake family on a Soviet mission that became real.", members: ["alexei-shostakov", "melina-vostokoff", "natasha-romanoff", "yelena-belova"] });

// MCU Parker
P({ id: "may-parker-mcu", name: "May Parker", actor: "Marisa Tomei", universe: M, died: "no-way-home" });
P({ id: "peter-parker", character: "peter-parker", universe: M });
P({ id: "mj", character: "mj", universe: M });
R("may-parker-mcu", "peter-parker", "adoptive", "homecoming", { label: "Aunt and guardian" });
R("peter-parker", "mj", "partner", "far-from-home", { label: "Girlfriend (she no longer remembers him)" });
families.push({ id: "parker-mcu", name: "The Parker Family (MCU)", universe: M, featured: false, focus: "peter-parker", tagline: "Peter and the aunt who raised him. His parents and Uncle Ben are never shown.", members: ["may-parker-mcu", "peter-parker", "mj"] });

// ---------------- Fantastic Four (Earth-828) ----------------
const F = "earth-828";
P({ id: "reed-richards", character: "reed-richards", universe: F });
P({ id: "sue-storm", character: "sue-storm", universe: F });
P({ id: "johnny-storm", character: "johnny-storm", universe: F });
P({ id: "franklin-richards", name: "Franklin Richards", universe: F, note: "Born during the Galactus crisis." });
R("reed-richards", "sue-storm", "spouse", "fantastic-four-first-steps");
parents("reed-richards", "sue-storm", ["franklin-richards"], "fantastic-four-first-steps");
R("sue-storm", "johnny-storm", "sibling", "fantastic-four-first-steps", { label: "Younger brother" });
families.push({ id: "richards-storm", name: "The Fantastic Four Family", universe: F, featured: true, focus: "franklin-richards", tagline: "Reed, Sue, Johnny and the newborn Franklin. Valeria exists only in the comics.", members: ["reed-richards", "sue-storm", "johnny-storm", "franklin-richards"] });

// ---------------- Fox X-Men films ----------------
const X = "fox-x-men";
P({ id: "erik-lehnsherr", character: "erik-lehnsherr", universe: X });
P({ id: "magda", name: "Magda", actor: "Carolina Bartczak", universe: X, died: "x-men-apocalypse" });
P({ id: "nina", name: "Nina", actor: "T'Shan Williams", universe: X, died: "x-men-apocalypse" });
P({ id: "peter-maximoff-fox", name: "Peter Maximoff", alias: "Quicksilver", actor: "Evan Peters", universe: X });
P({ id: "charles-xavier", character: "charles-xavier", universe: X });
P({ id: "raven-darkholme", character: "raven-darkholme", universe: X });
P({ id: "scott-summers", character: "scott-summers", universe: X });
P({ id: "alex-summers", name: "Alex Summers", alias: "Havok", actor: "Lucas Till", universe: X, died: "x-men-apocalypse" });
P({ id: "jean-grey-fox", name: "Jean Grey", alias: "Phoenix", actor: "Famke Janssen", universe: X });
P({ id: "logan", character: "logan", universe: X });
P({ id: "laura-kinney", name: "Laura", alias: "X-23", actor: "Dafne Keen", universe: X, note: "Grown from Logan's DNA by Transigen (2029)." });
R("erik-lehnsherr", "magda", "spouse", "x-men-apocalypse");
parents("erik-lehnsherr", "magda", ["nina"], "x-men-apocalypse");
R("erik-lehnsherr", "peter-maximoff-fox", "parent", "x-men-apocalypse", { note: "Peter knows; he never tells Erik in the film." });
R("charles-xavier", "raven-darkholme", "adoptive", "x-men-first-class", { label: "Foster sister, raised in the Xavier home" });
R("scott-summers", "alex-summers", "sibling", "x-men-apocalypse", { label: "Older brother" });
R("scott-summers", "jean-grey-fox", "partner", "x-men");
R("logan", "laura-kinney", "clone", "logan", { descent: true, label: "Created from his DNA; he becomes her father" });
// Four separate families in one continuity: grouped as "X-Men Bloodlines", never joined into one tree.
const XB = "x-men-bloodlines";
families.push({ id: "magneto-fox", collection: XB, name: "Magneto's Family (Fox films)", universe: X, featured: true, focus: "erik-lehnsherr", tagline: "Erik, the family he lost in Poland, and the son who never told him.", members: ["erik-lehnsherr", "magda", "nina", "peter-maximoff-fox"] });
families.push({ id: "xavier-fox", collection: XB, name: "Xavier and Raven (Fox films)", universe: X, featured: false, focus: "charles-xavier", tagline: "Raised together in the Xavier mansion.", members: ["charles-xavier", "raven-darkholme"] });
families.push({ id: "summers-fox", collection: XB, name: "The Summers Brothers (Fox films)", universe: X, featured: false, focus: "scott-summers", tagline: "Scott, his brother Alex, and Jean.", members: ["scott-summers", "alex-summers", "jean-grey-fox"] });
families.push({ id: "logan-fox", collection: XB, name: "Logan and Laura (Fox films)", universe: X, featured: false, focus: "logan", tagline: "A girl grown from Wolverine's DNA.", members: ["logan", "laura-kinney"] });

// ---------------- X-Men '97 (animated) ----------------
const A = "x-men-animated";
P({ id: "scott-summers-97", name: "Scott Summers", alias: "Cyclops", actor: "Ray Chase", universe: A });
P({ id: "jean-grey-97", name: "Jean Grey", alias: "Marvel Girl", actor: "Jennifer Hale", universe: A });
P({ id: "madelyne-pryor", name: "Madelyne Pryor", alias: "Goblin Queen", actor: "Jennifer Hale", universe: A, note: "A clone of Jean made by Mister Sinister." });
P({ id: "nathan-summers", name: "Nathan Summers", alias: "Cable", actor: "Chris Potter", universe: A });
R("scott-summers-97", "jean-grey-97", "spouse", "x-men-97");
R("jean-grey-97", "madelyne-pryor", "clone", "x-men-97", { label: "Clone, made by Mister Sinister" });
R("scott-summers-97", "madelyne-pryor", "partner", "x-men-97", { label: "Lived as his wife, believing she was Jean" });
parents("scott-summers-97", "madelyne-pryor", ["nathan-summers"], "x-men-97");
families.push({ id: "summers-97", collection: XB, name: "The Summers Family (X-Men '97)", universe: A, featured: true, focus: "scott-summers-97", tagline: "Cyclops, Jean, her clone Madelyne and their son Nathan, the future Cable.", members: ["scott-summers-97", "jean-grey-97", "madelyne-pryor", "nathan-summers"] });

// ---------------- Raimi Spider-Man ----------------
const RA = "raimi";
for (const id of ["peter-parker-raimi", "may-parker-raimi", "ben-parker-raimi", "mary-jane-watson-raimi", "norman-osborn-raimi", "harry-osborn-raimi"]) P({ id, character: id, universe: RA });
people.find((p) => p.id === "ben-parker-raimi")!.died = "spider-man-2002";
people.find((p) => p.id === "norman-osborn-raimi")!.died = "spider-man-2002";
people.find((p) => p.id === "harry-osborn-raimi")!.died = "spider-man-3";
R("ben-parker-raimi", "may-parker-raimi", "spouse", "spider-man-2002");
R("ben-parker-raimi", "peter-parker-raimi", "adoptive", "spider-man-2002", { label: "Uncle who raised him" });
R("may-parker-raimi", "peter-parker-raimi", "adoptive", "spider-man-2002", { label: "Aunt who raised him" });
R("peter-parker-raimi", "mary-jane-watson-raimi", "partner", "spider-man-2");
R("norman-osborn-raimi", "harry-osborn-raimi", "parent", "spider-man-2002");
families.push({ id: "parker-raimi", name: "The Parker Family (Raimi films)", universe: RA, featured: true, focus: "peter-parker-raimi", tagline: "Raised by Ben and May in Queens.", members: ["ben-parker-raimi", "may-parker-raimi", "peter-parker-raimi", "mary-jane-watson-raimi"] });
families.push({ id: "osborn-raimi", name: "The Osborn Family (Raimi films)", universe: RA, featured: false, focus: "harry-osborn-raimi", tagline: "Norman, the Green Goblin, and his son Harry.", members: ["norman-osborn-raimi", "harry-osborn-raimi"] });

// ---------------- Webb Spider-Man ----------------
const W = "webb";
P({ id: "richard-parker-webb", character: "richard-parker-webb", universe: W });
P({ id: "mary-parker-webb", name: "Mary Parker", actor: "Embeth Davidtz", universe: W });
for (const id of ["peter-parker-webb", "may-parker-webb", "ben-parker-webb", "gwen-stacy-webb", "george-stacy-webb", "harry-osborn-webb"]) P({ id, character: id, universe: W });
P({ id: "norman-osborn-webb", name: "Norman Osborn", actor: "Chris Cooper", universe: W, died: "amazing-spider-man-2" });
people.find((p) => p.id === "ben-parker-webb")!.died = "amazing-spider-man";
people.find((p) => p.id === "george-stacy-webb")!.died = "amazing-spider-man";
people.find((p) => p.id === "gwen-stacy-webb")!.died = "amazing-spider-man-2";
R("richard-parker-webb", "mary-parker-webb", "spouse", "amazing-spider-man");
parents("richard-parker-webb", "mary-parker-webb", ["peter-parker-webb"], "amazing-spider-man");
R("ben-parker-webb", "may-parker-webb", "spouse", "amazing-spider-man");
R("ben-parker-webb", "peter-parker-webb", "adoptive", "amazing-spider-man", { label: "Uncle who raised him" });
R("may-parker-webb", "peter-parker-webb", "adoptive", "amazing-spider-man", { label: "Aunt who raised him" });
R("george-stacy-webb", "gwen-stacy-webb", "parent", "amazing-spider-man");
R("peter-parker-webb", "gwen-stacy-webb", "partner", "amazing-spider-man");
R("norman-osborn-webb", "harry-osborn-webb", "parent", "amazing-spider-man-2");
families.push({ id: "parker-webb", name: "The Parker Family (Webb films)", universe: W, featured: false, focus: "peter-parker-webb", tagline: "Richard and Mary's secret, and the Stacys.", members: ["richard-parker-webb", "mary-parker-webb", "ben-parker-webb", "may-parker-webb", "peter-parker-webb", "george-stacy-webb", "gwen-stacy-webb"] });
families.push({ id: "osborn-webb", name: "The Osborn Family (Webb films)", universe: W, featured: false, focus: "harry-osborn-webb", tagline: "Norman Osborn and the son who inherits his illness.", members: ["norman-osborn-webb", "harry-osborn-webb"] });

// ---------------- Spider-Verse (animated) ----------------
const S = "spider-verse";
P({ id: "jefferson-davis", name: "Jefferson Davis", actor: "Brian Tyree Henry", universe: S });
P({ id: "rio-morales", name: "Rio Morales", actor: "Luna Lauren Vélez", universe: S });
P({ id: "aaron-davis", name: "Aaron Davis", alias: "Prowler", actor: "Mahershala Ali", universe: S, died: "into-the-spider-verse" });
P({ id: "miles-morales", character: "miles-morales", universe: S });
P({ id: "peter-b-parker", name: "Peter B. Parker", alias: "Spider-Man (Earth-616B)", actor: "Jake Johnson", universe: S });
P({ id: "mary-jane-watson-sv", name: "Mary Jane Watson", alias: "Earth-616B", actor: "Zoë Kravitz", universe: S });
P({ id: "mayday-parker", name: "Mayday Parker", universe: S });
R("jefferson-davis", "rio-morales", "spouse", "into-the-spider-verse");
parents("jefferson-davis", "rio-morales", ["miles-morales"], "into-the-spider-verse");
R("jefferson-davis", "aaron-davis", "sibling", "into-the-spider-verse", { label: "Brother" });
R("peter-b-parker", "mary-jane-watson-sv", "spouse", "into-the-spider-verse");
parents("peter-b-parker", "mary-jane-watson-sv", ["mayday-parker"], "across-the-spider-verse");
families.push({ id: "morales", name: "The Morales and Davis Family (Spider-Verse)", universe: S, featured: true, focus: "miles-morales", tagline: "Miles, his parents and his uncle Aaron, the Prowler, on Earth-1610.", members: ["jefferson-davis", "rio-morales", "aaron-davis", "miles-morales"] });
families.push({ id: "parker-616b", name: "Peter B. Parker's Family (Spider-Verse)", universe: S, featured: false, focus: "peter-b-parker", tagline: "Peter B., Mary Jane and their daughter Mayday, from Earth-616B.", members: ["peter-b-parker", "mary-jane-watson-sv", "mayday-parker"] });

// The same person in different continuities: linked for switching, never merged.
const IDENTITY: Record<string, string[]> = {
  "peter-parker": ["peter-parker", "peter-parker-raimi", "peter-parker-webb"],
  "may-parker": ["may-parker-mcu", "may-parker-raimi", "may-parker-webb"],
  "ben-parker": ["ben-parker-raimi", "ben-parker-webb"],
  "harry-osborn": ["harry-osborn-raimi", "harry-osborn-webb"],
  "norman-osborn": ["norman-osborn-raimi", "norman-osborn-webb"],
  "mary-jane-watson": ["mary-jane-watson-raimi", "mary-jane-watson-sv"],
  "jean-grey": ["jean-grey-fox", "jean-grey-97"],
  "scott-summers": ["scott-summers", "scott-summers-97"],
  quicksilver: ["pietro-maximoff", "peter-maximoff-fox"],
};
for (const [identity, ids] of Object.entries(IDENTITY))
  for (const id of ids) {
    const p = people.find((x) => x.id === id);
    if (!p) throw new Error(`identity: no person ${id}`);
    p.identity = identity;
  }

write("data/lineage.json", {
 note: "Family trees shown on screen, one universe per family. See scripts/migrations/2026-12-08-legacy-lineage.mts.",
 checked: "2026-12-08",
 people,
 families,
 relations,
});
let n = 0;
for (const f of families)
  history.push({ id: `lineage1208-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", kind: "added", entity: "character", ref: `family:${f.id}`, next: f.name, note: `${f.members.length} people, ${relations.filter((r) => f.members.includes(r.from) && f.members.includes(r.to)).length} relationships (${f.universe}).` });
write("data/history.json", history);
console.log(`lineage: ${people.length} people, ${families.length} families, ${relations.length} relationships`);
