/**
 * One-off migration (8 December 2026): an audit of every connection and project node.
 *
 * Checked automatically: every connection points at real projects, has a source, is not a
 * duplicate or a self-link; story links run forward in release order (the two that run backwards,
 * Captain Marvel → The Avengers and the Thor's Hammer one-shot → Thor, are prequels and correct).
 *
 * Removed: connections whose own note says there is no story link. They are drawn as crossings on
 * the timeline and the map, which suggests a link that does not exist:
 *  - reboots and unrelated adaptations (Fantastic Four 2015 → First Steps, Hulk 2003 → The
 *    Incredible Hulk, Ghost Rider 2007 → Ghost Rider 2028, Punisher 2004 → War Zone, Blade 1998 →
 *    the cancelled Marvel Studios Blade);
 *  - "same studio slate" or "same franchise, own continuity" links (Venom → Madame Web, Venom →
 *    Kraven, X-Men → Legion, X-Men → The Gifted, Agents of S.H.I.E.L.D. → Inhumans, Moon Knight →
 *    Werewolf by Night);
 *  - Loki → No Way Home and Loki → What If…?: unconfirmed readings that the films contradict (No Way
 *    Home attributes the breach to Strange's spell) or that rest only on release order.
 * Kept: labelled fan theories (shown only with "Fan theories" on), Venom → Morbius (Morbius refers
 * to the San Francisco incident) and Dark Phoenix → The New Mutants (same Fox setting).
 *
 * Status fixes ("upcoming" on this site means finished and awaiting release):
 *  - Beyond the Spider-Verse → in production (work-in-progress footage shown in October 2026).
 *  - Marvel Zombies: The Fist of Khonshu (Halloween 2028) and The Last Guardian (Halloween 2029)
 *    → in development (announced at NYCC 2026; nothing about production reported).
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-08-connection-audit.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-08T15:00:00Z";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("audit1208-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `audit1208-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

// ---- Connections
const REMOVE: [string, string, string][] = [
  ["fantastic-four-2015", "fantastic-four-first-steps", "An unrelated earlier adaptation; no story link."],
  ["hulk-2003", "incredible-hulk", "The 2008 film is a reboot, not a continuation; no story link."],
  ["ghost-rider", "ghost-rider-2028", "A new take on the character, unrelated to the 2007 film; no story link."],
  ["punisher-2004", "punisher-war-zone", "War Zone is a reboot, not a sequel; no story link."],
  ["blade", "blade-mcu", "The cancelled Marvel Studios film was a new take on the character; no story link."],
  ["venom", "madame-web", "Same Sony slate only; no story link."],
  ["venom", "kraven-the-hunter", "Same Sony slate only; no story link."],
  ["x-men", "legion", "Legion is in its own continuity; no story link."],
  ["x-men", "the-gifted", "The Gifted is in its own continuity; no story link."],
  ["agents-of-shield", "inhumans", "The two series never cross over; no story link."],
  ["moon-knight", "werewolf-by-night", "No story link; both are supernatural projects only."],
  ["loki", "no-way-home", "Unconfirmed reading; No Way Home attributes the breach to Strange's spell."],
  ["loki", "what-if", "Rested only on release order; no confirmed story link."],
];
const file: Any = read("data/connections.json");
for (const [from, to, why] of REMOVE) {
  const i = file.connections.findIndex((c: Any) => c.from === from && c.to === to);
  if (i < 0) throw new Error(`no connection ${from} → ${to}`);
  const c = file.connections[i];
  log({ kind: "removed", entity: "connection", ref: `${from}→${to}`, field: c.type, previous: `${c.type} (${c.confidence}): ${c.note}`, next: null, source: c.source, note: why });
  file.connections.splice(i, 1);
}

// ---- Project statuses
const pfile = "data/projects/upcoming.json";
const projects: Any[] = read(pfile);
const setStatus = (id: string, status: string, statusNote: string, source: string) => {
  const p = projects.find((x) => x.id === id);
  if (!p) throw new Error(`no project ${id}`);
  log({ kind: "status", entity: "project", ref: id, field: "status", previous: p.status, next: status, source, note: statusNote });
  p.status = status;
  p.statusNote = statusNote;
};
setStatus("beyond-the-spider-verse", "in-production", "In production; work-in-progress footage was shown in October 2026 and the first teaser on 4 December. Opens June 18, 2027", "btsv-wiki");
setStatus("marvel-zombies-fist-of-khonshu", "in-development", "Two-part Halloween special, planned for Halloween 2028 (announced at NYCC 2026); no exact date", "nycc-2026-looper");
setStatus("marvel-zombies-last-guardian", "in-development", "Two-part Halloween special, planned for Halloween 2029 (announced at NYCC 2026); no exact date", "nycc-2026-looper");

write("data/connections.json", file);
write(pfile, projects);
write("data/history.json", history);
console.log(`${n} history entries; ${file.connections.length} connections left`);
