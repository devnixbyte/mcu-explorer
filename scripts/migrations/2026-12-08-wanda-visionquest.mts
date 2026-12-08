/**
 * One-off migration (8 December 2026): Wanda Maximoff after the VisionQuest finale.
 *
 * VisionQuest's finale ("Forever", episode 8) ends with a post-credits scene in which Doctor Doom
 * finds Wanda under the rubble of Mount Wundagore and takes her (Kotaku; IBTimes UK). Before the
 * credits, Vision and Tommy talk about whether they will see her again. IBTimes adds that she opens
 * her eyes, which glow green; Kotaku does not describe that, so it is attributed, not stated as
 * fact. Neither report says whether she survived, was revived or is under Doom's control, and
 * Marvel has not confirmed her role in Avengers: Doomsday (that stays "reported").
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-08-wanda-visionquest.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-08T20:00:00Z";
const CHECKED = "2026-12-08";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("wanda1208-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `wanda1208-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

const sources: Any[] = read("data/sources.json");
const NEW_SOURCES = [
  {
    id: "visionquest-finale-kotaku",
    label: "Kotaku — VisionQuest's post-credits scene and what it means for Wanda",
    url: "https://kotaku.com/visionquest-post-credits-wanda-scarlet-witch-doctor-doom-doomsday-2000755899",
    kind: "press",
    publisher: "Kotaku",
    published: "2026-11-11",
    checked: CHECKED,
  },
  {
    id: "visionquest-finale-ibtimes",
    label: "IBTimes UK — Is Wanda alive? VisionQuest finale reveals Scarlet Witch's fate",
    url: "https://www.ibtimes.co.uk/visionquest-finale-scarlet-witch-return-doctor-doom-1831573",
    kind: "press",
    publisher: "IBTimes UK",
    published: "2026-11-11",
    checked: CHECKED,
  },
];
for (const s of NEW_SOURCES) if (!sources.some((x) => x.id === s.id)) sources.push(s);
write("data/sources.json", sources);

const characters: Any[] = read("data/characters.json");
const wanda = characters.find((c) => c.id === "wanda-maximoff");
if (!wanda) throw new Error("wanda-maximoff not found");

const status =
  "Found by Doctor Doom under the rubble of Mount Wundagore in VisionQuest's post-credits scene, which takes her for her power; reports say she opens her eyes, glowing green. Whether she survived, was revived or is under Doom's control is not established.";
log({ kind: "changed", entity: "character", ref: wanda.id, field: "status", previous: wanda.status, next: status, source: "visionquest-finale-kotaku", note: "VisionQuest finale post-credits scene; eye detail per IBTimes UK." });
wanda.status = status;

if (!wanda.appearances.includes("visionquest")) {
  wanda.appearances.push("visionquest");
  log({ kind: "added", entity: "character", ref: wanda.id, field: "appearances", next: "visionquest", source: "visionquest-finale-kotaku", note: "Post-credits scene of the finale." });
}

const arc = "VisionQuest: Vision and Tommy wonder whether they will see her again; after the credits, Doctor Doom claims her from under Mount Wundagore.";
if (!wanda.arcs.includes(arc)) {
  wanda.arcs.push(arc);
  log({ kind: "added", entity: "character", ref: wanda.id, field: "arcs", next: arc, source: "visionquest-finale-ibtimes" });
}

write("data/characters.json", characters);
write("data/history.json", history);
console.log(`Wanda updated; ${n} history entries`);
