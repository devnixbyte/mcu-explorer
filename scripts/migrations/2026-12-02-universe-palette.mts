/**
 * One-off migration (2 December 2026): the universe colour palette.
 *
 * Presentation only: no classification, Earth number or relationship changes. Colours follow the
 * design brief's hue families (crimson Sacred Timeline, amber TVA, violet What If…?, electric cyan
 * Fantastic Four, golden Fox X-Men, muted orange original X-Men timeline, coral Raimi, magenta
 * Webb, steel blue Sony, emerald Spider-Verse, yellow-orange X-Men animated, teal Marvel
 * Television, silver standalone, sky blue Friendly Neighborhood) and were chosen by searching those
 * families for the largest colour differences (CIEDE2000) under normal vision and simulated
 * protanopia, deuteranopia and tritanopia, with every colour at least 4.5:1 on the page
 * background. Worst-case pair: ΔE 2.0 → 13.1 (normal), 0.3–1.8 → 7.3 (colour-vision deficiency).
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-02-universe-palette.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");

const PALETTE: Record<string, string> = {
  "earth-616": "#e54855",
  tva: "#f1be7e",
  "what-if": "#ad99fb",
  "earth-828": "#1df0f8",
  "fox-x-men": "#f5d933",
  "fox-shared-history": "#f8f3c4",
  "fox-original-timeline": "#d07525",
  "earth-10005": "#f5d933",
  "fox-logan-future": "#b5a866",
  "live-action-spider-man": "#f28aa8",
  raimi: "#fe9793",
  webb: "#e959b2",
  ssu: "#6f93bf",
  "spider-verse": "#40daa6",
  "x-men-animated": "#d7a60a",
  yfnsm: "#8ac6f9",
  "marvel-tv": "#248a78",
  legacy: "#b6b8ca",
  noir: "#b647d2",
  unassigned: "#898b90",
};

const universes: Any[] = read("data/universes.json");
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("palette1202-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
for (const u of universes) {
  const next = PALETTE[u.id];
  if (!next) throw new Error(`no colour for ${u.id}`);
  if (u.color.toLowerCase() === next) continue;
  history.push({ id: `palette1202-${String(++n).padStart(4, "0")}`, at: "2026-12-02T12:00:00Z", origin: "manual", kind: "changed", entity: "universe", ref: u.id, field: "color", previous: u.color, next, note: "Design: universe colour palette (presentation only)." });
  u.color = next;
}
write("data/universes.json", universes);
write("data/history.json", history);
console.log(`${n} universe colours changed`);
