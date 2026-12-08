/**
 * One-off migration (8 December 2026): Wanda is alive.
 *
 * Follow-up to 2026-12-08-wanda-visionquest.mts. VisionQuest's post-credits scene shows her open
 * her eyes when Doctor Doom wakes her under Mount Wundagore (IBTimes UK; ComicBookMovie), so her
 * survival is shown on screen. Still unexplained: how she survived, and whether Doom controls her.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-08-wanda-alive.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("wandaalive1208-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
const characters: Any[] = read("data/characters.json");
const wanda = characters.find((c) => c.id === "wanda-maximoff");
if (!wanda) throw new Error("wanda-maximoff not found");

const status =
  "Alive. VisionQuest's post-credits scene shows Doctor Doom finding her under the rubble of Mount Wundagore and waking her; she opens her eyes, glowing green. How she survived, and whether she is under Doom's control, is not yet explained.";
history.push({
  id: "wandaalive1208-0001",
  at: "2026-12-08T20:30:00Z",
  origin: "research-audit",
  kind: "status",
  entity: "character",
  ref: wanda.id,
  field: "status",
  previous: wanda.status,
  next: status,
  source: "visionquest-finale-ibtimes",
  note: "Shown on screen: she opens her eyes in the post-credits scene.",
});
wanda.status = status;
write("data/characters.json", characters);
write("data/history.json", history);
console.log("Wanda marked alive");
