/**
 * One-off migration (3 December 2026): Avengers: Doomsday update, research cutoff 3 Dec 2026.
 *
 *  - Runtime: 151 minutes, from the BBFC's classification record (classified 3 Dec 2026, "151m 2s").
 *    Resolves the queued runtime claim (Joe Russo's "about two and a half hours", listings 151–165).
 *  - Ratings: 12A (UK) and PG-13 (US) are reported by the press. The BBFC record seen shows the
 *    content advice and runtime but not the category; the MPA's ratings site has no entry yet.
 *    Both stay "reported" and the US rating is queued for review.
 *  - Premiere: a Los Angeles world premiere on 14 December is reported, not confirmed by Marvel; a
 *    conflicting report names the El Capitan on 18 December. Recorded as reported, disagreement kept.
 *  - UK release 16 December 2026 (BBFC listing); US 18 December unchanged.
 *  - Cast: Hailee Steinfeld (Kate Bishop), confirmed by Marvel Studios' own post on 22 Nov 2026.
 *    The project's cast list now carries the full billed cast (33), not just six names.
 *  - Characters: records added for 16 billed Doomsday characters that had none, each with its past
 *    appearances; Kate Bishop linked as confirmed. Mobius stays "reported" (no official confirmation).
 *  - Not recorded: Wesley Holloway and Sandra Hüller (undisclosed roles, reported only); Tom Holland,
 *    Mark Ruffalo, Ryan Reynolds, Hugh Jackman (not confirmed); an India release on 17 December
 *    (one low-quality source only).
 * Nothing existing is overwritten silently: every change is logged with its previous value.
 *
 * Run: pnpm exec tsx scripts/migrations/2026-12-03-doomsday-update.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const AT = "2026-12-03T12:00:00Z";
const TODAY = "2026-12-03";
const ID = "avengers-doomsday";
const history: Any[] = read("data/history.json");
if (history.some((h) => h.id.startsWith("sync1203-"))) {
  console.error("Migration already applied.");
  process.exit(1);
}
let n = 0;
const log = (e: Omit<Any, "id" | "at" | "origin">) => history.push({ id: `sync1203-${String(++n).padStart(4, "0")}`, at: AT, origin: "research-audit", ...e });

// ---------------------------------------------------------------- sources
const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string) => {
  if (sources.some((x) => x.id === id)) return;
  sources.push({ id, label, url, kind, checked: TODAY });
};
S("doomsday-bbfc", "BBFC — Avengers: Doomsday classification record (classified 3 Dec 2026)", "https://www.bbfc.co.uk/release/avengers-doomsday-q29sbgvjdglvbjpwwc0xmdm0nzi1", "official");
S("doomsday-runtime-slashfilm", "/Film — Avengers: Doomsday's final runtime, from the BBFC filing (Dec 2026)", "https://www.slashfilm.com/2334795/avengers-doomsday-final-runtime/", "press");
S("doomsday-rating-stampede", "It's a Stampede — Avengers: Doomsday rated 12A (UK) and PG-13 (US) (Dec 2026)", "https://itsastampede.com/2026/12/03/the-rating-for-avengers-doomsday-has-been-revealed/", "press");
S("doomsday-steinfeld-cbm", "ComicBookMovie — Marvel Studios confirms Hailee Steinfeld's Kate Bishop for Avengers: Doomsday (Nov 2026)", "https://comicbookmovie.com/avengers/avengers-doomsday/avengers-doomsday-hailee-steinfeld-officially-announces-her-return-as-kate-bishop-a231138", "press");
S("doomsday-premiere-comicbasics", "ComicBasics — Avengers: Doomsday world premiere reportedly set for Los Angeles (Dec 2026)", "https://www.comicbasics.com/avengers-doomsday-world-premiere-reportedly-set-for-los-angeles-ahead-of-its-theatrical-debut/", "press");

// ---------------------------------------------------------------- project
const upcomingProjects: Any[] = read("data/projects/upcoming.json");
const p = upcomingProjects.find((x) => x.id === ID);
if (!p) throw new Error(`no project ${ID}`);
const setField = (field: string, next: unknown, source: string, note?: string) => {
  const previous = p[field];
  if (JSON.stringify(previous) === JSON.stringify(next)) return;
  p[field] = next;
  log({ kind: "changed", entity: "project", ref: ID, field, previous: previous ?? null, next, source, ...(note ? { note } : {}) });
};
setField("runtime", "151 min", "doomsday-bbfc", "BBFC classification record: 151m 2s (2D and 3D). Supersedes the ~150 min director estimate and the 151–165 min listings.");
setField("statusNote", "Classified by the BBFC on 3 December 2026; filming ran April–September 2025", "doomsday-bbfc");
setField(
  "cast",
  [
    ["Robert Downey Jr.", "Victor von Doom / Doctor Doom"],
    ["Chris Evans", "Steve Rogers"],
    ["Chris Hemsworth", "Thor"],
    ["Pedro Pascal", "Reed Richards / Mister Fantastic"],
    ["Paul Rudd", "Scott Lang / Ant-Man"],
    ["Anthony Mackie", "Sam Wilson / Captain America"],
    ["Florence Pugh", "Yelena Belova / Black Widow"],
    ["Vanessa Kirby", "Sue Storm / Invisible Woman"],
    ["Ebon Moss-Bachrach", "Ben Grimm / The Thing"],
    ["Wyatt Russell", "John Walker / U.S. Agent"],
    ["Channing Tatum", "Remy LeBeau / Gambit"],
    ["Simu Liu", "Xu Shang-Chi"],
    ["Hayley Atwell", "Peggy Carter"],
    ["Tom Hiddleston", "Loki"],
    ["James Marsden", "Scott Summers / Cyclops"],
    ["Joseph Quinn", "Johnny Storm / Human Torch"],
    ["Sebastian Stan", "Bucky Barnes / Winter Soldier"],
    ["David Harbour", "Alexei Shostakov / Red Guardian"],
    ["Letitia Wright", "Shuri / Black Panther"],
    ["Lewis Pullman", "Bob Reynolds / Sentry"],
    ["Kelsey Grammer", "Hank McCoy / Beast"],
    ["Kathryn Newton", "Cassie Lang"],
    ["Danny Ramirez", "Joaquin Torres / Falcon"],
    ["Winston Duke", "M'Baku"],
    ["Alan Cumming", "Kurt Wagner / Nightcrawler"],
    ["Hannah John-Kamen", "Ava Starr / Ghost"],
    ["Rebecca Romijn", "Raven Darkhölme / Mystique"],
    ["Hailee Steinfeld", "Kate Bishop"],
    ["Tenoch Huerta Mejía", "Namor"],
    ["Mabel Cadena", "Namora"],
    ["Alex Livinalli", "Attuma"],
    ["Ian McKellen", "Erik Lehnsherr / Magneto"],
    ["Patrick Stewart", "Charles Xavier / Professor X"],
  ],
  "doomsday-wiki",
  "Full billed cast (the March 2025 announcement plus Hailee Steinfeld, confirmed by Marvel Studios on 22 Nov 2026).",
);
for (const s of ["doomsday-bbfc", "doomsday-steinfeld-cbm"])
  if (!p.sources.includes(s)) {
    p.sources.push(s);
    log({ kind: "changed", entity: "project", ref: ID, field: "sources", previous: null, next: s, source: s });
  }

// ---------------------------------------------------------------- upcoming entry
const upcoming: Any = read("data/upcoming.json");
const e = upcoming.entries.find((x: Any) => x.project === ID);
if (!e) throw new Error(`no upcoming entry ${ID}`);
const setEntry = (k: string, v: unknown, source: string, note?: string) => {
  if (JSON.stringify(e[k]) === JSON.stringify(v)) return;
  log({ kind: "changed", entity: "upcoming", ref: ID, field: k, previous: e[k] ?? null, next: v, source, ...(note ? { note } : {}) });
  e[k] = v;
};
setEntry("production", "Post-production. Filming ran from April to September 2025 at Pinewood Studios. Classified by the BBFC on 3 December 2026 (151 minutes); released in UK cinemas on 16 December and in the US on 18 December 2026.", "doomsday-bbfc");
if (!e.confirmedCast.some(([a]: [string]) => a === "Hailee Steinfeld")) {
  const previous = e.confirmedCast.length;
  e.confirmedCast.push(["Hailee Steinfeld", "Kate Bishop"]);
  log({ kind: "changed", entity: "upcoming", ref: ID, field: "confirmedCast", previous: `${previous} names`, next: "+ Hailee Steinfeld as Kate Bishop", source: "doomsday-steinfeld-cbm", note: "Marvel Studios' own post (22 Nov 2026): 'before she returns in Avengers: Doomsday'." });
}
setEntry(
  "reported",
  [
    ...e.reported.filter((r: string) => !/runtime/i.test(r)),
    "Ratings: 12A in the UK (BBFC content advice: moderate violence, threat, injury detail, language) and PG-13 in the US (violence/action, bloody images, and language), per press reports. The BBFC record confirms the advice and runtime; the MPA's ratings site does not list the film yet.",
    "World premiere reported for Los Angeles on 14 December 2026 (invite-only, per an events listing). Marvel has not confirmed it, and another report names the El Capitan Theatre on 18 December.",
    "Wesley Holloway and Sandra Hüller are reported in roles Marvel has not announced.",
  ],
  "doomsday-rating-stampede",
  "Runtime line removed: superseded by the BBFC record (151 min). Ratings and premiere added as reported.",
);
setEntry("sources", [...new Set([...e.sources, "doomsday-bbfc", "doomsday-steinfeld-cbm", "doomsday-rating-stampede", "doomsday-premiere-comicbasics"])], "doomsday-bbfc");
setEntry("checked", TODAY, "doomsday-bbfc");
upcoming.lastVerified = TODAY;

// ---------------------------------------------------------------- characters
const characters: Any[] = read("data/characters.json");
const linkUpcoming = (id: string, state: "confirmed" | "reported") => {
  const c = characters.find((x) => x.id === id);
  if (!c) throw new Error(`no character ${id}`);
  if (c.upcoming.some(([pid]: [string]) => pid === ID)) return;
  c.upcoming.push([ID, state]);
  log({ kind: "changed", entity: "character", ref: id, field: "upcoming", previous: null, next: `${ID} (${state})`, source: "doomsday-steinfeld-cbm" });
};
linkUpcoming("kate-bishop", "confirmed");

const add = (c: Omit<Any, "upcoming">) => {
  if (characters.some((x) => x.id === c.id)) return;
  characters.push({ ...c, upcoming: [[ID, "confirmed"]] });
  log({ kind: "added", entity: "character", ref: c.id, next: c.name, source: "doomsday-wiki", note: "Billed in Avengers: Doomsday's announced cast; past appearances from the projects already recorded." });
};
add({ id: "johnny-storm", name: "Johnny Storm", alias: "Human Torch", actors: ["Joseph Quinn"], universe: "earth-828", appearances: ["fantastic-four-first-steps"], relationships: [["sue-storm", "Sister"], ["reed-richards", "Brother-in-law"], ["ben-grimm", "Teammate"]], arcs: ["Flies and flames as one of Earth-828's Fantastic Four."], status: "Alive", bio: "The youngest of the Fantastic Four, able to engulf himself in flame and fly." });
add({ id: "ben-grimm", name: "Ben Grimm", alias: "The Thing", actors: ["Ebon Moss-Bachrach"], universe: "earth-828", appearances: ["fantastic-four-first-steps"], relationships: [["reed-richards", "Best friend"], ["johnny-storm", "Teammate"], ["sue-storm", "Teammate"]], arcs: ["The Fantastic Four's rock-skinned strongman."], status: "Alive", bio: "Reed Richards's oldest friend, transformed by cosmic rays into a living mass of rock." });
add({ id: "alexei-shostakov", name: "Alexei Shostakov", alias: "Red Guardian", actors: ["David Harbour"], universe: "earth-616", appearances: ["black-widow", "thunderbolts"], relationships: [["yelena-belova", "Adoptive daughter"]], arcs: ["Soviet super-soldier turned reluctant member of the Thunderbolts."], status: "Alive", bio: "The Soviet Union's answer to Captain America, and the father figure of Yelena Belova." });
add({ id: "bob-reynolds", name: "Bob Reynolds", alias: "Sentry", actors: ["Lewis Pullman"], universe: "earth-616", appearances: ["thunderbolts"], relationships: [["yelena-belova", "Friend"]], arcs: ["A test subject of the O.X.E. Group's super-soldier programme."], status: "Alive", bio: "A man given enormous power by a secret experiment, along with a darkness of his own." });
add({ id: "cassie-lang", name: "Cassie Lang", alias: "", actors: ["Kathryn Newton", "Emma Fuhrmann", "Abby Ryder Fortson"], universe: "earth-616", appearances: ["ant-man", "ant-man-and-the-wasp", "endgame", "quantumania"], relationships: [["scott-lang", "Father"]], arcs: ["Grows up during the Blip and builds a suit of her own."], status: "Alive", bio: "Scott Lang's daughter, a scientist and activist with a shrinking suit of her own." });
add({ id: "m-baku", name: "M'Baku", alias: "", actors: ["Winston Duke"], universe: "earth-616", appearances: ["black-panther", "infinity-war", "endgame", "wakanda-forever"], relationships: [["shuri", "Ally"]], arcs: ["Rival turned ally of Wakanda's throne."], status: "Alive", bio: "Leader of Wakanda's Jabari Tribe." });
add({ id: "joaquin-torres", name: "Joaquin Torres", alias: "Falcon", actors: ["Danny Ramirez"], universe: "earth-616", appearances: ["falcon-and-winter-soldier", "brave-new-world"], relationships: [["sam-wilson", "Partner"]], arcs: ["Air Force officer who takes up the Falcon mantle."], status: "Alive", bio: "Sam Wilson's partner in the field, flying as the new Falcon." });
add({ id: "ava-starr", name: "Ava Starr", alias: "Ghost", actors: ["Hannah John-Kamen"], universe: "earth-616", appearances: ["ant-man-and-the-wasp", "thunderbolts"], relationships: [["yelena-belova", "Teammate"]], arcs: ["From quantum-scarred assassin to member of the Thunderbolts."], status: "Alive", bio: "A former assassin whose molecular instability lets her phase through solid matter." });
add({ id: "namor", name: "Namor", alias: "", actors: ["Tenoch Huerta Mejía"], universe: "earth-616", appearances: ["wakanda-forever"], relationships: [["shuri", "Rival"]], arcs: ["Ruler of Talokan, who clashed with Wakanda and then made peace."], status: "Alive", bio: "The long-lived ruler of the hidden undersea kingdom of Talokan." });
add({ id: "namora", name: "Namora", alias: "", actors: ["Mabel Cadena"], universe: "earth-616", appearances: ["wakanda-forever"], relationships: [["namor", "Ruler"]], arcs: [], status: "Alive", bio: "One of Talokan's fiercest warriors." });
add({ id: "attuma", name: "Attuma", alias: "", actors: ["Alex Livinalli"], universe: "earth-616", appearances: ["wakanda-forever"], relationships: [["namor", "Ruler"]], arcs: [], status: "Alive", bio: "A general of Talokan's warriors." });
add({ id: "scott-summers", name: "Scott Summers", alias: "Cyclops", actors: ["James Marsden"], universe: "earth-10005", appearances: ["x-men", "x2", "x-men-last-stand", "days-of-future-past"], relationships: [["charles-xavier", "Mentor"]], arcs: ["Field leader of Xavier's X-Men."], status: "Alive", bio: "The X-Men's field leader, whose eyes fire uncontrollable optic blasts." });
add({ id: "hank-mccoy", name: "Hank McCoy", alias: "Beast", actors: ["Kelsey Grammer", "Nicholas Hoult"], universe: "earth-10005", appearances: ["x-men-first-class", "x-men-last-stand", "days-of-future-past", "x-men-apocalypse", "dark-phoenix", "the-marvels"], relationships: [["charles-xavier", "Mentor"]], arcs: ["Scientist and X-Man; Grammer's older Hank appears in The Marvels' mid-credits scene."], status: "Alive", bio: "A brilliant scientist whose mutation gave him blue fur and great strength." });
add({ id: "kurt-wagner", name: "Kurt Wagner", alias: "Nightcrawler", actors: ["Alan Cumming", "Kodi Smit-McPhee"], universe: "earth-10005", appearances: ["x2", "x-men-apocalypse", "dark-phoenix"], relationships: [["charles-xavier", "Mentor"]], arcs: [], status: "Alive", bio: "A devout teleporting mutant." });
add({ id: "raven-darkholme", name: "Raven Darkhölme", alias: "Mystique", actors: ["Rebecca Romijn", "Jennifer Lawrence"], universe: "earth-10005", appearances: ["x-men", "x2", "x-men-last-stand", "x-men-first-class", "days-of-future-past", "x-men-apocalypse", "dark-phoenix"], relationships: [["erik-lehnsherr", "Ally"], ["charles-xavier", "Foster brother"]], arcs: [], status: "Varies by timeline", bio: "A shapeshifter who can take on anyone's appearance." });
add({ id: "remy-lebeau", name: "Remy LeBeau", alias: "Gambit", actors: ["Channing Tatum"], universe: "unassigned", appearances: ["deadpool-and-wolverine"], relationships: [["wade-wilson", "Ally"], ["logan", "Ally"]], arcs: ["First seen stranded in the Void in Deadpool & Wolverine."], status: "Alive", bio: "A mutant who charges objects with kinetic energy. His home universe has not been stated on screen, so he is not placed in one." });

// ---------------------------------------------------------------- review queue
const review: Any = read("data/review.json");
const i = review.unverified.findIndex((u: Any) => u.ref === ID && /runtime/i.test(u.claim));
if (i >= 0) {
  const [old] = review.unverified.splice(i, 1);
  log({ kind: "changed", entity: "upcoming", ref: ID, field: "review: unverified", previous: old.claim, next: "resolved", source: "doomsday-bbfc", note: "BBFC classification: 151 minutes." });
}
if (!review.unverified.some((u: Any) => u.ref === ID && /PG-13/.test(u.claim)))
  review.unverified.push({ ref: ID, claim: "US rating PG-13 (violence/action, bloody images, and language)", reason: "Reported by the press on 3 Dec 2026; the MPA's ratings site (filmratings.com) has no entry for the film yet." });
if (!review.unverified.some((u: Any) => u.ref === ID && /premiere/i.test(u.claim)))
  review.unverified.push({ ref: ID, claim: "World premiere in Los Angeles on 14 December 2026", reason: "Reported from an events listing; not confirmed by Marvel, and another report names the El Capitan Theatre on 18 December." });

write("data/sources.json", sources);
write("data/projects/upcoming.json", upcomingProjects);
write("data/upcoming.json", upcoming);
write("data/characters.json", characters);
write("data/review.json", review);
write("data/history.json", history);
console.log(`${n} history entries; ${characters.length} characters; ${sources.length} sources`);
