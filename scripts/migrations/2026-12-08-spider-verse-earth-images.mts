/**
 * One-off migration (8 December 2026): film images for the Spider-Verse Earths.
 *
 * Six Earths have an image from the films on Wikipedia (non-free, used there under fair use to
 * identify the character). Each was checked by eye: it shows that world's Spider-person as they
 * look in the films. Stored at their original size in public/artwork/earths/.
 * Not used: Wikipedia's Miguel O'Hara image (comics art, not the film). The other Earths have no
 * film image on Wikipedia and keep their drawn banner.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-08-spider-verse-earth-images.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-08T19:00:00Z";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("svimg1208-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `svimg1208-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

const IMAGES: Record<string, { file: string; width: number; height: number; kind: "character" | "title-card"; check: string }> = {
  "Earth-1610": { file: "File:Miles Morales (Across the Spider-Verse).jpg", width: 316, height: 316, kind: "character", check: "Miles Morales as he appears in Across the Spider-Verse." },
  "Earth-65": { file: "File:Gwen Stacy (Spider-Woman) from Across the Spider-Verse.png", width: 265, height: 376, kind: "character", check: "Gwen Stacy as Spider-Woman in Across the Spider-Verse." },
  "Earth-50101": { file: "File:Spider-Man (Pavitr Prabhakar) Film Character.jpeg", width: 316, height: 316, kind: "character", check: "Pavitr Prabhakar swinging over Mumbattan, from the film." },
  "Earth-138": { file: "File:Hobie Brown (Across the Spider-Verse).jpg", width: 276, height: 362, kind: "character", check: "Hobie Brown as he appears in Across the Spider-Verse." },
  "Earth-22191": { file: "File:Margo Kess (Across the Spider-Verse).png", width: 358, height: 278, kind: "character", check: "Margo Kess as she appears in Across the Spider-Verse." },
  "Earth-67": { file: "File:Spiderman1967.jpg", width: 369, height: 258, kind: "title-card", check: "The title card of the 1967 Spider-Man cartoon." },
};

const data: Any = read("data/spider-verse-earths.json");
for (const e of data.earths) {
  const img = IMAGES[e.number];
  if (!img) continue;
  const slug = e.number.toLowerCase();
  e.image = {
    src: `/artwork/earths/${slug}.webp`,
    file: img.file,
    page: `https://en.wikipedia.org/wiki/${encodeURIComponent(img.file.replace(/ /g, "_"))}`,
    width: img.width,
    height: img.height,
    kind: img.kind,
    license: "Non-free; used on Wikipedia under fair use to identify the character",
    verified: "2026-12-08",
    check: `Visual check: ${img.check}`,
  };
  log({ kind: "added", entity: "universe", ref: "spider-verse", field: `earths.${e.number}.image`, next: img.file, source: "wiki-atsv", note: img.check });
}
write("data/spider-verse-earths.json", data);
write("data/history.json", history);
console.log(`added ${n} images`);
