/**
 * One-off migration (9 December 2026): character pictures for Legacy & Lineage.
 *
 * Every person in the family trees gets a picture of the character (a still, poster or, for
 * animated characters, the show's own art) instead of the actor's photo. Wikipedia has character
 * images for only about a third of them, so all come from the fan wiki of the right continuity,
 * so they look alike:
 *  - MCU and Fantastic Four: Marvel Cinematic Universe Wiki
 *  - Fox X-Men films: X-Men Movies Wiki
 *  - Raimi and Webb Spider-Man films: Spider-Man Films Wiki
 *  - Spider-Verse films: Spider-Verse Wiki
 *  - X-Men '97: Marvel Database (Earth-92131 pages)
 * Each is the lead image of the character's page, cropped square from the top to 400 × 400 and
 * stored in public/artwork/characters/<person id>.webp. All 106 were checked by eye on 9 December
 * 2026; exceptions are noted in the table.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-09-lineage-character-images.mts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const WIKI: Record<string, string> = {
  marvelcinematicuniverse: "Marvel Cinematic Universe Wiki",
  xmenmovies: "X-Men Movies Wiki",
  "spiderman-films": "Spider-Man Films Wiki",
  spiderverse: "Spider-Verse Wiki",
  marvel: "Marvel Database",
};

// person id, wiki, page title, file
const IMAGES: [string, string, string, string][] = [
  ["howard-stark", "marvelcinematicuniverse", "Howard Stark", "Howard_Stark_Infobox.png"],
  ["maria-stark", "marvelcinematicuniverse", "Maria Stark", "Maria_Stark_Infobox.png"],
  ["tony-stark", "marvelcinematicuniverse", "Iron Man", "Iron_Man_Infobox.jpg"],
  ["pepper-potts", "marvelcinematicuniverse", "Pepper Potts", "Rescue_Infobox.png"],
  ["morgan-stark", "marvelcinematicuniverse", "Morgan Stark", "Morgan_H._Stark.png"],
  ["bor", "marvelcinematicuniverse", "Bor", "Bor.png"], // brightened (dark still)
  ["odin", "marvelcinematicuniverse", "Odin", "Odin_Infobox.png"],
  ["frigga", "marvelcinematicuniverse", "Frigga", "Frigga_Profile.png"],
  ["hela", "marvelcinematicuniverse", "Hela", "Hela_Infobox.png"],
  ["thor", "marvelcinematicuniverse", "Thor", "Thor_Infobox.jpg"],
  ["loki", "marvelcinematicuniverse", "Loki", "Loki_Infobox.png"],
  ["laufey", "marvelcinematicuniverse", "Laufey", "Laufey_Infobox.jpg"], // brightened (dark still)
  ["gorr", "marvelcinematicuniverse", "Gorr the God Butcher", "Gorr_Infobox.png"],
  ["love", "marvelcinematicuniverse", "Love", "LoveTLAT.png"],
  ["wanda-maximoff", "marvelcinematicuniverse", "Scarlet Witch", "Scarlet_Witch_Infobox.jpg"],
  ["pietro-maximoff", "marvelcinematicuniverse", "Quicksilver", "Quicksilver_Infobox.jpg"],
  ["vision", "marvelcinematicuniverse", "Vision", "Vision_Infobox.jpg"],
  ["billy-maximoff", "marvelcinematicuniverse", "Wiccan", "Wiccan_Infobox.png"],
  ["tommy-maximoff", "marvelcinematicuniverse", "Speed", "Speed_Infobox.png"],
  ["tchaka", "marvelcinematicuniverse", "T'Chaka", "T-chaka.PNG"],
  ["ramonda", "marvelcinematicuniverse", "Ramonda", "Ramonda_Infobox.png"], // brightened (dark still)
  ["tchalla", "marvelcinematicuniverse", "T'Challa", "T'Challa_Infobox.jpg"],
  ["shuri", "marvelcinematicuniverse", "Black Panther", "Black_Panther_Infobox.jpg"],
  ["njobu", "marvelcinematicuniverse", "N'Jobu", "N'Jobu.png"], // brightened (dark still)
  ["killmonger", "marvelcinematicuniverse", "Erik Killmonger", "Black_Panther_Textless_Character_Poster_03.jpg"],
  ["nakia", "marvelcinematicuniverse", "Nakia", "Black_Panther_Wakanda_Forever_poster_025_Textless.jpg"],
  ["toussaint", "marvelcinematicuniverse", "T'Challa II", "Toussaint_T'Challa_Infobox.png"],
  ["hank-pym", "marvelcinematicuniverse", "Hank Pym", "Hank_Pym_Quantumania.jpg"],
  ["janet-van-dyne", "marvelcinematicuniverse", "Janet van Dyne", "Janet_van_Dyne_Quantumania.jpg"],
  ["hope-van-dyne", "marvelcinematicuniverse", "Wasp", "Wasp_Quantumania.jpg"],
  ["scott-lang", "marvelcinematicuniverse", "Ant-Man", "Ant-Man_Infobox.png"],
  ["maggie-lang", "marvelcinematicuniverse", "Maggie Lang", "Maggie_Ant-Man_and_the_Wasp.png"],
  ["cassie-lang", "marvelcinematicuniverse", "Cassie Lang", "Cassie_Lang_Infobox.jpg"],
  ["ego", "marvelcinematicuniverse", "Ego", "Ego_Infobox.png"],
  ["meredith-quill", "marvelcinematicuniverse", "Meredith Quill", "Meredith_Quill_Infobox.png"],
  ["peter-quill", "marvelcinematicuniverse", "Star-Lord", "Star-Lord_Infobox.jpg"],
  ["yondu", "marvelcinematicuniverse", "Yondu", "Yondu_Infobox.png"],
  ["thanos", "marvelcinematicuniverse", "Thanos", "Thanos_Infobox.png"],
  ["gamora", "marvelcinematicuniverse", "Gamora", "Gamora_Infobox.jpg"],
  ["nebula", "marvelcinematicuniverse", "Nebula", "Nebula_Vol._3.jpg"],
  ["wenwu", "marvelcinematicuniverse", "Xu Wenwu", "Wenwu_Infobox.jpg"],
  ["ying-li", "marvelcinematicuniverse", "Ying Li", "Ying_Li.jpg"],
  ["shang-chi", "marvelcinematicuniverse", "Shang-Chi", "Shang-Chi_Infobox.jpg"],
  ["xialing", "marvelcinematicuniverse", "Xu Xialing", "Xialing_infobox_poster.jpg"],
  ["ying-nan", "marvelcinematicuniverse", "Ying Nan", "Ying_Nan_Textless_Poster.jpg"],
  ["aisha", "marvelcinematicuniverse", "Aisha", "Aisha_Infobox.jpg"],
  ["hasan", "marvelcinematicuniverse", "Hasan", "Hasan_infobox.png"],
  ["sana-ali", "marvelcinematicuniverse", "Sana Ali", "Sana_Ali.png"],
  ["muneeba-khan", "marvelcinematicuniverse", "Muneeba Khan", "Muneeba_Khan.png"],
  ["yusuf-khan", "marvelcinematicuniverse", "Yusuf Khan", "Yusuf_Khan.png"],
  ["kamala-khan", "marvelcinematicuniverse", "Ms. Marvel", "Ms._Marvel_Infobox.png"],
  ["aamir-khan", "marvelcinematicuniverse", "Aamir Khan", "Aamir_Khan_Infobox.png"],
  ["tyesha-hillman", "marvelcinematicuniverse", "Tyesha Hillman", "Tyesha_Profile.png"],
  ["clint-barton", "marvelcinematicuniverse", "Hawkeye", "Hawkeye_Infobox.jpg"],
  ["laura-barton", "marvelcinematicuniverse", "Laura Barton", "Laura_Barton_Infobox.png"],
  ["lila-barton", "marvelcinematicuniverse", "Lila Barton", "Lila_Barton_Infobox.png"],
  ["cooper-barton", "marvelcinematicuniverse", "Cooper Barton", "Cooper_Barton.png"],
  ["nathaniel-barton", "marvelcinematicuniverse", "Nathaniel Barton", "Nathaniel_Pietro_Barton_Profile.png"],
  ["alexei-shostakov", "marvelcinematicuniverse", "Red Guardian", "Red_Guardian_Infobox.jpg"],
  ["melina-vostokoff", "marvelcinematicuniverse", "Melina Vostokoff", "MelinaVostokoffProfilePic.jpeg"],
  ["natasha-romanoff", "marvelcinematicuniverse", "Natasha Romanoff", "Natasha_Romanoff_Infobox.jpg"],
  ["yelena-belova", "marvelcinematicuniverse", "Black Widow", "Black_Widow_Infobox.jpg"],
  ["may-parker-mcu", "marvelcinematicuniverse", "May Parker", "May_Parker.jpg"],
  ["peter-parker", "marvelcinematicuniverse", "Spider-Man", "Spider-Man_Infobox.jpg"],
  ["mj", "marvelcinematicuniverse", "Michelle Jones", "Michelle_Jones_Infobox.jpg"],
  ["reed-richards", "marvelcinematicuniverse", "Mister Fantastic", "Mister_Fantastic_Infobox.png"],
  ["sue-storm", "marvelcinematicuniverse", "Invisible Woman", "Invisible_Woman_Infobox.png"],
  ["johnny-storm", "marvelcinematicuniverse", "Human Torch", "Human_Torch_Infobox.png"],
  ["franklin-richards", "marvelcinematicuniverse", "Franklin Richards", "Baby_Franklin_Infobox.jpg"],
  ["erik-lehnsherr", "xmenmovies", "Magneto", "Magneto_XMFC_Textless.jpg"],
  ["magda", "xmenmovies", "Magda", "Magda.png"],
  ["nina", "xmenmovies", "Nina", "Nina.png"],
  ["peter-maximoff-fox", "xmenmovies", "Quicksilver", "Xmen014.png"],
  ["charles-xavier", "xmenmovies", "Professor X", "Xavier_promo.jpg"],
  ["raven-darkholme", "xmenmovies", "Mystique", "Raven_promo.jpg"],
  ["scott-summers", "xmenmovies", "Cyclops", "Scott_Summers_(XMOW_-_Infobox).png"],
  ["alex-summers", "xmenmovies", "Havok/Revised Timeline", "Ead56b5c0d0058ac4f9a910f3523d4ed.jpg"],
  ["jean-grey-fox", "xmenmovies", "Jean Grey", "Phoenix_18.jpg"],
  ["logan", "xmenmovies", "Wolverine", "Wolverine_(DoFP_Promotional_Image).jpg"],
  ["laura-kinney", "xmenmovies", "Laura", "X-23_Laura.jpg"],
  ["scott-summers-97", "marvel", "Scott Summers (Earth-92131)", "X-Men_'97_Promotional_006.jpg"],
  ["jean-grey-97", "marvel", "Jean Grey (Earth-92131)", "X-Men_'97_Promotional_004.jpg"],
  [
    "madelyne-pryor",
    "marvel",
    "Madelyne Pryor (Earth-92131)",
    "Madelyne_Pryor_(Earth-92131)_from_X-Men_'97_Concept_Art_001.jpg",
  ],
  [
    "nathan-summers",
    "marvel",
    "Nathan Summers (Earth-92131)",
    "Nathan_Summers_(Earth-92131)_from_X-Men_'97_Concept_Art_001.jpg",
  ],
  ["peter-parker-raimi", "spiderman-films", "Spider-Man (Tobey Maguire)", "Spider-Man_-_Profile_Pic.png"],
  ["may-parker-raimi", "spiderman-films", "Aunt May (Rosemary Harris)", "S2_Aunt_May.png"],
  ["ben-parker-raimi", "spiderman-films", "Uncle Ben (Cliff Robertson)", "Uncle_Ben.jpg"],
  [
    "mary-jane-watson-raimi",
    "spiderman-films",
    "Mary Jane Watson (Kirsten Dunst)",
    "Mary_Jane_Watson_(Kirsten_Dunst).jpg",
  ],
  [
    "norman-osborn-raimi",
    "spiderman-films",
    "Green Goblin (Willem Dafoe)",
    "Official_Green_Goblin_No_Way_Home_Poster.jpg",
  ],
  ["harry-osborn-raimi", "spiderman-films", "Harry Osborn (James Franco)", "New_Goblin_Poster_2.jpg"],
  ["richard-parker-webb", "spiderman-films", "Richard Parker (Campbell Scott)", "Richard_Parker.png"],
  ["mary-parker-webb", "spiderman-films", "Mary Parker (Embeth Davidtz)", "Mary_Parker.jpg"],
  [
    "peter-parker-webb",
    "spiderman-films",
    "Spider-Man (Andrew Garfield)",
    "Spider-Man_(Andrew_Garfield)_Profile_Pic.png",
  ],
  ["may-parker-webb", "spiderman-films", "Aunt May (Sally Field)", "TASM_Aunt_May.jpg"],
  ["ben-parker-webb", "spiderman-films", "Uncle Ben (Martin Sheen)", "2012_Ben_Parker.png"],
  ["gwen-stacy-webb", "spiderman-films", "Gwen Stacy (Emma Stone)", "Stone_Gwen_Stacy.jpg"],
  ["george-stacy-webb", "spiderman-films", "George Stacy (Denis Leary)", "George_Stacy_TASM.jpg"],
  ["harry-osborn-webb", "spiderman-films", "Green Goblin (Dane DeHaan)", "TASM2_Harry.jpg"],
  ["norman-osborn-webb", "spiderman-films", "Norman Osborn (Chris Cooper)", "2014_Osborn.png"], // page's second image; the lead image is an Oscorp logo
  [
    "jefferson-davis",
    "spiderverse",
    "Jefferson Morales (Earth-1610)",
    "Jefferson_Morales_(Earth-1610)_from_Spider-Man_Across_the_Spider-Verse_001.jpg",
  ],
  ["rio-morales", "spiderverse", "Rio Morales (Earth-1610)", "Riomoraless.jpg"],
  ["aaron-davis", "spiderverse", "Aaron Davis (Earth-1610)", "Aaron_Davis_(E-1610)_001.png"],
  ["miles-morales", "spiderverse", "Miles Morales (Earth-1610)", "MilesStare.jpg"],
  ["peter-b-parker", "spiderverse", "Peter Parker (Earth-616)", "Peterbparkeratsv.jpg"],
  ["mary-jane-watson-sv", "spiderverse", "Mary Jane Watson (Earth-616)", "Screenshot_2023-04-06_8.23.49_PM.png"],
  ["mayday-parker", "spiderverse", "May Parker (Earth-616)", "Screenshot_2023-04-11_11.49.42_AM.png"],
];
const NOTES: Record<string, string> = {
  bor: "brightened (dark still)",
  laufey: "brightened (dark still)",
  ramonda: "brightened (dark still)",
  njobu: "brightened (dark still)",
  "norman-osborn-webb": "page's second image; the lead image is an Oscorp logo",
};

const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("charimg1209-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
const lineage = read("data/lineage.json");
let n = 0;
for (const [id, wiki, title, file] of IMAGES) {
  const p = lineage.people.find((x: Any) => x.id === id);
  if (!p) throw new Error(`no person ${id}`);
  const src = `/artwork/characters/${id}.webp`;
  if (!existsSync(`${root}public${src}`)) throw new Error(`missing ${src}`);
  p.image = {
    src,
    page: `https://${wiki}.fandom.com/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
    credit: WIKI[wiki],
    file,
    license: "Promotional or production image of the character, used for identification under fair use",
    verified: "2026-12-09",
    ...(NOTES[id] ? { note: NOTES[id] } : {}),
  };
  history.push({
    id: `charimg1209-${String(++n).padStart(4, "0")}`,
    at: "2026-12-09T10:00:00Z",
    origin: "research-audit",
    kind: "added",
    entity: "character",
    ref: id,
    field: "image",
    next: src,
    source: p.image.page,
    note: `Character picture from ${WIKI[wiki]}`,
  });
}
if (lineage.people.some((p: Any) => !p.image)) throw new Error("a person is still without a picture");
write("data/lineage.json", lineage);
write("data/history.json", history);
console.log(`${n} character pictures`);
