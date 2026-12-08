/**
 * One-off migration for the 23 November 2026 Earth designation audit.
 *
 *  - Renames each universe's free-text `designation` to `tagline`: it mixed real Earth numbers with
 *    descriptions ("Tobey Maguire's Peter Parker", "Outside time").
 *  - Adds a structured `earth` record: a primary designation (or none), alternate designations,
 *    each with its type (on-screen / published / comics / unconfirmed), where it appears, its
 *    source and how it was verified.
 *  - Adds the sources used and records every change in data/history.json; claims that could not
 *    be confirmed go to the review queue's "unverified" list.
 *
 * Rules applied: no number is assigned without a traceable source; a comics or handbook number is
 * never assumed to be the screen designation (and vice versa); a TVA branch identifier is never an
 * Earth designation; a number is never shared between universes; unconfirmed numbers are kept only
 * as labelled alternates, never as primary.
 *
 * Kept in the repository so the audit is reproducible; it refuses to run twice.
 * Run: pnpm exec tsx scripts/migrations/2026-11-23-earth-designations.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const universes: Any[] = read("data/universes.json");
if (universes.some((u) => u.earth)) {
  console.error("Migration already applied (universes have an `earth` record).");
  process.exit(1);
}

const AT = "2026-11-23T12:00:00Z";
const TODAY = "2026-11-23";

// ---------------------------------------------------------------- sources
const sources: Any[] = read("data/sources.json");
const S = (id: string, label: string, url: string, kind: string, extra: Any = {}) => {
  if (!sources.some((x) => x.id === id)) sources.push({ id, label, url, kind, checked: TODAY, ...extra });
};
S(
  "d23-ff-earth-828",
  "D23 — The Fantastic Four: First Steps cast talks putting their “whole hearts” into Marvel Studios' cosmic action-adventure",
  "https://d23.com/the-fantastic-four-first-steps-cast-talks-putting-their-whole-hearts-into-marvel-studios-cosmic-action-adventure/",
  "official",
  { publisher: "D23 (The Walt Disney Company)", published: "2025-07-24" },
);
S(
  "wiki-mcu-multiverse",
  "Wikipedia — Multiverse (Marvel Cinematic Universe)",
  "https://en.wikipedia.org/wiki/Multiverse_(Marvel_Cinematic_Universe)",
  "reference",
);
S(
  "wiki-xmen-tas",
  "Wikipedia — X-Men: The Animated Series",
  "https://en.wikipedia.org/wiki/X-Men:_The_Animated_Series",
  "reference",
);
S(
  "slashfilm-mom-616",
  "/Film — Doctor Strange in the Multiverse of Madness finally gives the MCU an official designation",
  "https://www.slashfilm.com/855101/doctor-strange-in-the-multiverse-of-madness-finally-gives-the-mcu-an-official-designation",
  "press",
  { publisher: "/Film" },
);
S(
  "inverse-616-838-199999",
  "Inverse — The Marvel multiverse explained: Earth-616 vs. Earth-838 vs. Earth-199999",
  "https://www.inverse.com/entertainment/marvel-earth-616-earth-838-doctor-strange-2",
  "press",
  { publisher: "Inverse", published: "2022-05-05" },
);
S(
  "inverse-dw-10005",
  "Inverse — Deadpool & Wolverine's Earth-10005 and the X-Men, explained",
  "https://www.inverse.com/entertainment/deadpool-and-wolverine-earth-10005-x-men-explained",
  "press",
  { publisher: "Inverse" },
);
S(
  "gamesradar-dw-canon",
  "GamesRadar+ — Is Deadpool & Wolverine part of the MCU? Its ties to canon explained",
  "https://www.gamesradar.com/entertainment/marvel-movies/is-deadpool-and-wolverine-part-of-the-mcu",
  "press",
  { publisher: "GamesRadar+" },
);
S(
  "cbm-shakman-828",
  "ComicBookMovie.com — The Fantastic Four director reveals designation of First Steps' Earth",
  "https://comicbookmovie.com/fantastic-four/the-fantastic-four-director-reveals-designation-of-first-steps-earth-four-new-villains-confirmed-a222704",
  "press",
  { publisher: "ComicBookMovie.com" },
);
S(
  "gamesradar-atsv-worlds",
  "GamesRadar+ — All the alternate worlds and Spidey variants in Spider-Man: Across the Spider-Verse",
  "https://www.gamesradar.com/spider-man-across-the-spider-verse-alternate-worlds",
  "press",
  { publisher: "GamesRadar+" },
);
S(
  "thedirect-spider-universes",
  "The Direct — Marvel's cinematic Spider-Man universes (fan-database designations)",
  "https://thedirect.com/article/marvel-cinematic-spider-man-universes",
  "interpretation",
  { publisher: "The Direct" },
);
S(
  "fandomwire-timeline-book-616",
  "FandomWire — report that the official MCU timeline book places the Sacred Timeline on Earth-616",
  "https://fandomwire.com/the-marvels-star-iman-vellani-might-have-been-upset-with-new-marvel-book-that-completely-demolishes-mcus-continuity-with-one-revelation/",
  "interpretation",
  { publisher: "FandomWire" },
);

// ---------------------------------------------------------------- designations
const D = (d: Any) => ({ evidence: [], ...d });
type Earth = { primary: Any | null; alternates: Any[]; continuityType: string; note?: string };
const EARTH: Record<string, Earth> = {
  "earth-616": {
    continuityType: "film-and-television",
    primary: D({
      number: "Earth-616",
      type: "on-screen",
      appearsIn:
        "Doctor Strange in the Multiverse of Madness: the Earth-838 Christine Palmer names Strange's home reality Earth-616.",
      project: "multiverse-of-madness",
      date: "2022-05-06",
      source: "wiki-mcu-multiverse",
      evidence: ["slashfilm-mom-616", "inverse-616-838-199999"],
      verification: "corroborated",
      note: "The MCU's main reality shares its number with the main Marvel Comics universe, but they are different continuities.",
    }),
    alternates: [
      D({
        number: "Earth-199999",
        type: "published",
        appearsIn:
          "Official Handbook of the Marvel Universe A to Z, Vol. 5 (hardcover, 2008): Marvel Comics' reference designation for the film universe.",
        date: null,
        source: "wiki-mcu-multiverse",
        evidence: ["inverse-616-838-199999"],
        verification: "corroborated",
        note: "A comics-reference designation that predates the on-screen Earth-616; not used interchangeably with it here.",
      }),
      D({
        number: "Earth-199999",
        type: "on-screen",
        appearsIn:
          "Spider-Man: Across the Spider-Verse (Sony Pictures Animation): Miguel O'Hara refers to the MCU as Earth-199999. Co-director Kemp Powers later described the line as a meta gag.",
        project: "across-the-spider-verse",
        date: "2023-06-02",
        source: "wiki-mcu-multiverse",
        verification: "corroborated",
      }),
      D({
        number: "Earth-616",
        type: "published",
        appearsIn:
          "Marvel Studios' The Marvel Cinematic Universe: An Official Timeline (DK, 2023), reported to place the Sacred Timeline on Earth-616.",
        date: null,
        source: "timeline-book",
        evidence: ["fandomwire-timeline-book-616"],
        verification: "unverified",
        note: "The book's page could not be read; only a fan-news report of its wording was found.",
      }),
    ],
  },
  tva: {
    continuityType: "outside-time",
    primary: null,
    alternates: [],
    note: "The TVA exists outside time and has no Earth designation. Branch identifiers shown on TVA monitors are not Earth designations.",
  },
  "what-if": {
    continuityType: "animated",
    primary: null,
    alternates: [],
    note: "The series visits many realities; none has been given an official Earth number.",
  },
  "earth-828": {
    continuityType: "film",
    primary: D({
      number: "Earth-828",
      type: "published",
      appearsIn:
        "D23 (The Walt Disney Company), 24 July 2025: “In this alternate universe — Earth-828, to be precise”. Director Matt Shakman also gave the designation at the film's London press event.",
      date: "2025-07-24",
      source: "d23-ff-earth-828",
      evidence: ["cbm-shakman-828", "wiki-mcu-multiverse"],
      verification: "inspected",
      note: "The number honours Jack Kirby's birthday, 28 August.",
    }),
    alternates: [],
  },
  "earth-10005": {
    continuityType: "film",
    primary: D({
      number: "Earth-10005",
      type: "on-screen",
      appearsIn: "Deadpool & Wolverine: the TVA refers to Wade Wilson's home reality, the world of the Fox X-Men films, as Earth-10005.",
      project: "deadpool-and-wolverine",
      date: "2024-07-26",
      source: "wiki-mcu-multiverse",
      evidence: ["gamesradar-dw-canon", "inverse-dw-10005"],
      verification: "corroborated",
      note: "The earlier Fox films did not use a number on screen; Deadpool & Wolverine is its first official on-screen use.",
    }),
    alternates: [],
  },
  raimi: {
    continuityType: "film",
    primary: null,
    alternates: [
      D({
        number: "Earth-96283",
        type: "unconfirmed",
        appearsIn: "Used by fan reference databases and some press for the Raimi films; not traced to an official Marvel or Sony publication.",
        date: null,
        source: "thedirect-spider-universes",
        verification: "unverified",
      }),
    ],
    note: "No Way Home's official script calls it the “Raimi-verse”; no official Earth number has been established.",
  },
  webb: {
    continuityType: "film",
    primary: null,
    alternates: [
      D({
        number: "Earth-120703",
        type: "unconfirmed",
        appearsIn: "Used by fan reference databases and some press for the Amazing Spider-Man films; not traced to an official publication.",
        date: null,
        source: "thedirect-spider-universes",
        verification: "unverified",
      }),
    ],
    note: "No official Earth number has been established for the Amazing Spider-Man films.",
  },
  ssu: {
    continuityType: "film",
    primary: D({
      number: "Earth-688",
      type: "on-screen",
      appearsIn: "Spider-Man: Across the Spider-Verse: the Spot's visit to Eddie Brock's world, which the film labels Earth-688.",
      project: "across-the-spider-verse",
      date: "2023-06-02",
      source: "wiki-mcu-multiverse",
      evidence: ["gamesradar-atsv-worlds"],
      verification: "corroborated",
      note: "Given in a Sony Pictures Animation film rather than one of the live-action films; Marvel Comics uses Earth-688 for an unrelated reality.",
    }),
    alternates: [],
  },
  "spider-verse": {
    continuityType: "animated",
    primary: D({
      number: "Earth-1610",
      type: "on-screen",
      appearsIn: "Spider-Man: Across the Spider-Verse: Miles Morales's home dimension is identified as Earth-1610.",
      project: "across-the-spider-verse",
      date: "2023-06-02",
      source: "gamesradar-atsv-worlds",
      verification: "corroborated",
      note: "The record covers the films' world; Marvel Comics' Ultimate Universe also uses Earth-1610 but is a different continuity.",
    }),
    alternates: [],
  },
  "x-men-animated": {
    continuityType: "animated",
    primary: D({
      number: "Earth-92131",
      type: "published",
      appearsIn: "Official Handbook of the Marvel Universe A to Z, Vol. 5 (hardcover, 2008) lists X-Men: The Animated Series on Earth-92131.",
      date: null,
      source: "wiki-xmen-tas",
      verification: "corroborated",
      note: "A comics-reference designation for the 1992 series. X-Men '97 continues that series, but no separate official designation for it has been found.",
    }),
    alternates: [],
  },
  yfnsm: {
    continuityType: "animated",
    primary: null,
    alternates: [],
    note: "Presented as an alternate timeline; no Earth number has been given.",
  },
  "marvel-tv": {
    continuityType: "grouping",
    primary: null,
    alternates: [],
    note: "Groups Marvel Television series whose continuity with the films is unconfirmed; no single Earth designation applies.",
  },
  legacy: {
    continuityType: "grouping",
    primary: null,
    alternates: [],
    note: "Groups separate standalone continuities rather than one universe, so no single Earth designation applies.",
  },
  noir: {
    continuityType: "television",
    primary: null,
    alternates: [],
    note: "The series' own reality has not been given an Earth number. (The comics' Spider-Man Noir comes from a separately numbered comics reality, which is not assumed to be this one.)",
  },
  unassigned: {
    continuityType: "grouping",
    primary: null,
    alternates: [],
    note: "Holds announced projects whose universe is not yet established; not a universe, so no designation applies.",
  },
};

// ---------------------------------------------------------------- apply
const projects: Any[] = ["mcu-films", "mcu-series", "legacy", "upcoming"].flatMap((f) => read(`data/projects/${f}.json`));
const history: Any[] = read("data/history.json");
let seq = 0;
const log = (e: Any) => history.push({ id: `earth-${String(++seq).padStart(4, "0")}`, at: AT, origin: "research-audit", entity: "universe", ...e });

for (const u of universes) {
  const e = EARTH[u.id];
  if (!e) throw new Error(`No designation research recorded for universe ${u.id}`);
  const first = projects.filter((p) => p.universe === u.id && p.release).sort((a, b) => a.release.localeCompare(b.release))[0];
  const previous = u.designation;
  u.tagline = /^Earth-\d+$/.test(previous)
    ? { "earth-616": "Main MCU reality", "earth-828": "Retro-futurist alternate Earth", "earth-10005": "Fox X-Men films" }[u.id as string] ?? previous
    : previous.replace(/^Earth-1610 and beyond$/, "Miles Morales and the Spider-Society");
  delete u.designation;
  u.earth = { ...e, firstAppearance: first?.id ?? null, lastVerified: TODAY };
  log({
    kind: "changed",
    ref: u.id,
    field: "earth.primary",
    previous,
    next: e.primary ? e.primary.number : null,
    source: e.primary?.source,
    note: e.primary
      ? `${e.primary.number}: ${e.primary.type} designation (${e.primary.verification}).`
      : `No official Earth designation. ${e.note ?? ""}`.trim(),
  });
  for (const a of e.alternates)
    log({ kind: "added", ref: u.id, field: "earth.alternates", next: a.number, source: a.source, note: `${a.type} designation (${a.verification}).` });
  // Keep key order readable: designation data next to the description.
  const { earth, ...rest } = u;
  Object.keys(u).forEach((k) => delete u[k]);
  Object.assign(u, rest, { earth });
}

const review: Any = read("data/review.json");
review.unverified.push(
  {
    ref: "raimi",
    claim: "Earth-96283",
    reason: "Only fan databases and press that repeat them; no official Marvel or Sony source found. Kept as an unconfirmed alternate.",
  },
  {
    ref: "webb",
    claim: "Earth-120703",
    reason: "Only fan databases and press that repeat them; no official Marvel or Sony source found. Kept as an unconfirmed alternate.",
  },
  {
    ref: "earth-616",
    claim: "The official timeline book's Earth-616 wording",
    reason: "dk.com rate-limited and marvel.com returned 403 to our tools; only a fan-news report was found.",
  },
  {
    ref: "earth-616 / earth-10005 / spider-verse / ssu",
    claim: "On-screen designations",
    reason: "Films cannot be inspected by our tools; each is corroborated by consistent reliable reporting, so marked corroborated rather than inspected.",
  },
);

write("data/universes.json", universes);
write("data/sources.json", sources);
write("data/history.json", history);
write("data/review.json", review);
console.log(
  `universes: ${universes.length}, with a primary designation: ${universes.filter((u) => u.earth.primary).length}, history entries added: ${seq}`,
);
