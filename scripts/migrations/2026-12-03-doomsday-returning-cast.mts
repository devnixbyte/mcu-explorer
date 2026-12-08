/**
 * One-off migration (3 December 2026): checks the Avengers: Doomsday "expected to return" names,
 * research cutoff 3 Dec 2026. Runs after 2026-12-03-doomsday-update.mts.
 *
 * Finding: none of the seven is officially confirmed for Doomsday. No Marvel, Disney or Sony
 * statement or cast list names them; Wikipedia's billed cast does not include them.
 *  - Ruffalo (Banner), Wilson (Mobius), Quan (O.B.), Cordero (Casey) and Strong (Miss Minutes, voice)
 *    appear on screen in the new scenes added to Avengers: Endgame Encore (released 25 Sep 2026),
 *    which the press reports were taken from Doomsday. Joe Russo said Banner is "involved in the
 *    story that revolves around Doom" but would not confirm an appearance. Wilson is reported (via
 *    a press account of an ET Now interview, not quoted directly) as saying Mobius returns.
 *  - Olsen (Wanda): a post-credits tease at the end of VisionQuest; Marvel has not confirmed her.
 *  - Dryden (Ralph, TVA): only Wikipedia names him; no press source found.
 * So: the Encore record gains the on-screen cast and character appearances it was missing;
 * Doomsday keeps them under "reported", now with the basis spelled out; Banner and Wanda are linked
 * to Doomsday as "reported" (Mobius already was); the claims go to the review queue.
 * Nothing is added to Doomsday's confirmed cast.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-03-doomsday-returning-cast.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-03T18:00:00Z";
const TODAY = "2026-12-03";
const ID = "avengers-doomsday";
const ENCORE = "endgame-encore";
const history: Any[] = read("data/history.json");
if (!history.some((h) => h.id.startsWith("sync1203-"))) {
  console.error("Run 2026-12-03-doomsday-update.mts first.");
  process.exit(1);
}
if (history.some((h) => h.id.startsWith("sync1203b-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `sync1203b-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

// ---------------------------------------------------------------- sources
const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY });
};
S("encore-five-cbm", "ComicBookMovie — Endgame Encore's new scenes add Ruffalo, Wilson, Quan, Cordero and Strong (Sep 2026)", "https://comicbookmovie.com/avengers/avengers-doomsday/avengers-doomsday-officially-adds-five-more-mcu-actors-following-avengers-endgame-encore-a230052", "press");
S("doomsday-ruffalo-comicbasics", "ComicBasics — Mark Ruffalo's Hulk and Avengers: Doomsday; Joe Russo declines to confirm (Nov 2026)", "https://www.comicbasics.com/mark-ruffalos-hulk-is-officially-back-for-avengers-doomsday-after-months-of-denials-and-winks/", "press");
S("doomsday-wilson-comicbasics", "ComicBasics — Owen Wilson on Mobius's return in Avengers: Doomsday (Nov 2026)", "https://www.comicbasics.com/?p=203640", "press");
S("doomsday-wanda-screenrant", "Screen Rant — Scarlet Witch's VisionQuest tease and Avengers: Doomsday", "https://screenrant.com/avengers-doomsday-scarlet-witch-doom-villain-team/", "press");

// ---------------------------------------------------------------- Endgame Encore (on screen, released)
const films: Any[] = read("data/projects/mcu-films.json");
const encore = films.find((x) => x.id === ENCORE);
if (!encore) throw new Error(`no project ${ENCORE}`);
for (const [actor, role] of [
  ["Ke Huy Quan", "Ouroboros \"O.B.\" (new scenes)"],
  ["Eugene Cordero", "Casey (new scenes)"],
  ["Tara Strong", "Miss Minutes (voice, new scenes)"],
]) {
  if (encore.cast.some(([a]: [string]) => a === actor)) continue;
  encore.cast.push([actor, role]);
  log({ kind: "changed", entity: "project", ref: ENCORE, field: "cast", previous: null, next: `+ ${actor} as ${role}`, source: "encore-five-cbm", note: "On screen in the re-release's added post-credits scene." });
}
if (!encore.sources.includes("encore-five-cbm")) {
  encore.sources.push("encore-five-cbm");
  log({ kind: "changed", entity: "project", ref: ENCORE, field: "sources", previous: null, next: "encore-five-cbm", source: "encore-five-cbm" });
}

// ---------------------------------------------------------------- upcoming entry
const upcoming: Any = read("data/upcoming.json");
const e = upcoming.entries.find((x: Any) => x.project === ID);
if (!e) throw new Error(`no upcoming entry ${ID}`);
const OLD = /expected to return/;
const previous = e.reported.find((r: string) => OLD.test(r)) ?? null;
const lines = [
  "Mark Ruffalo (Bruce Banner), Owen Wilson (Mobius), Ke Huy Quan (O.B.), Eugene Cordero (Casey) and Tara Strong (voice of Miss Minutes) appear in the new scenes added to Avengers: Endgame Encore (September 2026), which press reports say were taken from Doomsday. Marvel has not added them to the announced cast. Joe Russo said Banner is \"involved in the story that revolves around Doom\" but would not confirm an appearance; Wilson is reported to have said Mobius returns.",
  "Elizabeth Olsen's Wanda Maximoff is teased in VisionQuest's post-credits scene, which the press reads as setting up Doomsday. Marvel has not confirmed her.",
  "James Dryden (Ralph, of the TVA) is named only by Wikipedia; no press or official source was found.",
];
const i = e.reported.findIndex((r: string) => OLD.test(r));
const next = [...e.reported];
next.splice(i >= 0 ? i : 0, i >= 0 ? 1 : 0, ...lines);
log({ kind: "changed", entity: "upcoming", ref: ID, field: "reported", previous, next: lines.join(" | "), source: "encore-five-cbm", note: "Checked all seven names on 3 Dec 2026: none officially confirmed. Basis for each now stated." });
e.reported = next;
const before = e.sources;
e.sources = [...new Set([...e.sources, "encore-five-cbm", "doomsday-ruffalo-comicbasics", "doomsday-wilson-comicbasics", "doomsday-wanda-screenrant"])];
log({ kind: "changed", entity: "upcoming", ref: ID, field: "sources", previous: `${before.length} sources`, next: `${e.sources.length} sources`, source: "encore-five-cbm" });

// ---------------------------------------------------------------- characters
const characters: Any[] = read("data/characters.json");
const C = (id: string) => {
  const c = characters.find((x) => x.id === id);
  if (!c) throw new Error(`no character ${id}`);
  return c;
};
for (const id of ["bruce-banner", "mobius"]) {
  const c = C(id);
  if (c.appearances.includes(ENCORE)) continue;
  c.appearances.push(ENCORE);
  log({ kind: "changed", entity: "character", ref: id, field: "appearances", previous: null, next: `+ ${ENCORE}`, source: "encore-five-cbm", note: "On screen in the re-release's added scenes." });
}
for (const [id, source] of [
  ["bruce-banner", "doomsday-ruffalo-comicbasics"],
  ["wanda-maximoff", "doomsday-wanda-screenrant"],
]) {
  const c = C(id);
  if (c.upcoming.some(([pid]: [string]) => pid === ID)) continue;
  c.upcoming.push([ID, "reported"]);
  log({ kind: "changed", entity: "character", ref: id, field: "upcoming", previous: null, next: `${ID} (reported)`, source });
}

// ---------------------------------------------------------------- review queue
const review: Any = read("data/review.json");
const queue = (claim: string, reason: string) => {
  if (!review.unverified.some((u: Any) => u.ref === ID && u.claim === claim)) review.unverified.push({ ref: ID, claim, reason });
};
queue("Mark Ruffalo, Owen Wilson, Ke Huy Quan, Eugene Cordero and Tara Strong are in the cast", "Based on Endgame Encore's added scenes, reported as Doomsday footage. No Marvel cast confirmation; the Russos declined to confirm Ruffalo.");
queue("Elizabeth Olsen returns as Wanda Maximoff", "Based on VisionQuest's post-credits tease. Marvel has not confirmed her for Doomsday.");
queue("James Dryden appears as Ralph (TVA)", "Named only by Wikipedia; no press or official source found.");

write("data/sources.json", sources);
write("data/projects/mcu-films.json", films);
write("data/upcoming.json", upcoming);
write("data/characters.json", characters);
write("data/review.json", review);
write("data/history.json", history);
console.log(`${n} history entries; ${sources.length} sources; ${review.unverified.length} unverified`);
