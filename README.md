<div align="center">

# MCU Explorer

**An interactive map of the Marvel multiverse.**<br>
Every film and series, the universe it belongs to, the story links between them, and the families that run through them all.

[![Next.js 16](https://img.shields.io/badge/Next.js-16-000?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-149eca?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
<br>
![Made by devnix](https://img.shields.io/badge/made%20by-devnix-e5484d?style=for-the-badge)
![Unofficial fan project](https://img.shields.io/badge/unofficial-fan%20project-555?style=for-the-badge)

**141 projects** · **18 universes** · **239 sourced connections** · **102 characters** · **23 family trees**

[Features](#features) · [Gallery](#gallery) · [How it works](#how-it-works) · [Getting started](#getting-started) · [Credits](#data-sources-and-credits)

<br>

<img src="docs/screenshots/01-universe-overview.webp" width="100%" alt="The Universe map: the Sacred Timeline (Earth-616) at the centre as a red galaxy of poster nodes, with the Fox X-Men, Spider-Man, Fantastic Four, TVA, What If…? and Marvel Television universes arranged around it, each labelled with its Earth number and project count, and lines for the confirmed connections between them.">

<sub><i>A fan project made by <b>devnix</b>. Not affiliated with Marvel, Disney or Sony.</i></sub>

</div>

## Why it exists

Marvel's screen stories no longer fit in one list. A single film can follow up a Disney+ series, bring in characters from a Fox or Sony universe, and set up a crossover two years away. Release order, in-story order and "what do I need to have seen" are three different questions.

MCU Explorer answers them as one connected dataset. It records which universe each project belongs to and why, links projects through sourced story connections, and keeps the evidence with every claim. Everything else is built on that: the multiverse map, the timeline, the character pages and the Watch Guide. That is what makes it different from a movie list. Confirmed links, interpretations and fan theories are kept apart and labelled, and only confirmed links decide what you are told to watch first.

## Features

- **Multiverse map.** 141 projects across 18 universes, with the Sacred Timeline at the centre and its branches and other continuities in orbit. Poster nodes, cross-universe connections, universe focus and folding, character overlays, and a relationship layout.
- **Timeline.** Every universe on its own lane, with branch points and crossings, in release, in-universe or episode order. A single-column list view on phones.
- **Project dossiers.** Release and production status, canon classification with its source, Earth designation, runtime and credits, what to watch before and after, seasons and episodes, and a verification status for the facts shown.
- **Earth designations.** An archive of each universe's Earth number. Numbers shown on screen, in official publications, comics-only and unconfirmed are kept apart, and none is guessed.
- **Characters.** 102 characters with portraits, appearances and relationships. Different versions (for example each Peter Parker) are separate records grouped by identity.
- **Legacy & Lineage.** Interactive family trees for 23 Marvel families: the Starks, Asgard's royal family, the Maximoffs, Wakanda, the Khans, the Fantastic Four, the X-Men bloodlines, the Parkers of every Spider-Man continuity and more. Generations are laid out in rows. Lines show birth, adoption, marriage, partners, siblings and clones. You can zoom, pan, pinch, collapse branches, trace a bloodline up or down, and find how two people are related. Every relationship names the film or series that shows it, and each continuity keeps its own tree, so versions of a character are never merged.
- **Spider-Verse Earths.** Every Earth the Spider-Verse films visit or name, with its number, who comes from it and the source.
- **Watch Guide.** Pick a goal and a path (Essential MCU, Infinity Saga, Deadpool & Wolverine…), see the prerequisites with the reason each one is included, and track progress by title or episode. Custom watchlists can be shared.
- **Where to watch.** Every film and series page lists legitimate places to stream, rent or buy it, for the reader's region (India by default). Links open the title's own page on each service. Availability confirmed for a country is labelled as such; a service that only has a page for the title is shown as "listed, not verified". See [`docs/streaming.md`](docs/streaming.md).
- **Release countdown.** A small, optional card on the map counts down to the next announced release, with filters and previous/next. It minimizes to a pill, closes to a single button, and can be turned off.
- **Upcoming and updates.** Dates and production status with confirmed, reported and rumoured information kept separate, plus a refresh log, a review queue and a change history.
- **Sources.** Every classification and relationship with its evidence and a six-level verification scale.
- **Loading screen.** The first visit opens with a short intro that lists the app's real start-up work (records indexed, map laid out, opening posters decoded) and lights a node as each task finishes. Returning visits get a shorter version, and reloads in the same session skip it.
- **Search.** <kbd>⌘K</kbd> across projects, characters, actors, universes and Earth numbers.

## Gallery

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/02-focused-universe.webp" alt="Avengers: Endgame selected on the Universe map: its story connections light up across the Sacred Timeline and out to Loki in the Time Variance Authority, and a side panel shows its poster, canon classification, timeline position and what to watch before it.">
      <p><b>Focus a project.</b> Selecting Avengers: Endgame lights up its confirmed story links, even across universes, and opens its details: canon classification, timeline position, and what to watch before and after.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/03-timeline.webp" alt="The Timeline from 2006 to 2019: horizontal lanes for the Sacred Timeline, Marvel Television, the Fox X-Men timelines, the Fantastic Four universe and others, with poster nodes in release order and curved lines where stories cross between lanes.">
      <p><b>Timeline lanes.</b> Each universe on its own lane in release order, with the official crossings between them. Here: the Infinity Saga years alongside Marvel Television and the Fox X-Men split.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/04-project-details.webp" alt="The Avengers: Endgame project page with its poster, release status, MCU Sacred Timeline classification marked officially confirmed, IMDb and Rotten Tomatoes links, release date, chronological placement, runtime, studio, directors, universe, Earth designation, phase and importance.">
      <p><b>Project dossier.</b> Status, canon classification and its source, Earth designation, credits, and links out to IMDb and Rotten Tomatoes.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/05-characters.webp" alt="The Characters page: a grid of character cards with portraits, each showing the character's name, alias, number of appearances and universe, above universe filter chips.">
      <p><b>Characters.</b> Searchable by character, alias or actor, filterable by universe, with each card showing appearances and home universe.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/06-watch-guide.webp" alt="The Watch Guide preparing for Avengers: Doomsday: a summary with 20 titles, an estimated watch time and 35 percent watched, a Continue watching button, the viewing-plan builder, poster cards marked Recommended with the reason each is included, and a progress panel.">
      <p><b>Watch Guide.</b> Preparing for Avengers: Doomsday on the Essential path: 20 titles, each with the reason it's included, plus progress tracking and Continue Watching.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/07-earth-designations.webp" alt="The Universe Designation Archive: summary counts of 20 universes audited and 8 official Earth numbers, filters by designation type, and a table listing Earth-616 and Earth-199999 for the Sacred Timeline with their designation type, verification and sources.">
      <p><b>Earth designations.</b> Which numbers are official and how each is established: on screen, in a publication, or not at all.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/10-legacy-lineage.webp" alt="The Legacy and Lineage page: the heading Marvel Legacies, counts of 23 family trees, 106 people, 115 relationships and 7 continuities, a search box, and featured family tree cards with character pictures.">
      <p><b>Legacy &amp; Lineage.</b> Marvel families as interactive trees, searchable by character, family or universe.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/11-family-tree.webp" alt="The Asgardian royal family tree in four generation rows: Bor; Odin married to Frigga, and Laufey; Hela, Gorr, Thor and Loki; and Love. Loki is selected: his biological line to Laufey is solid, his adoptive lines to Odin and Frigga are dashed, and a panel lists his parents, the parents who raised him and his siblings, each with the film that shows it.">
      <p><b>Family trees.</b> Loki selected: his birth father Laufey, the parents who raised him (dashed) and his siblings, each with the film that shows it.</p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/08-mobile.webp" width="100%" alt="Three phone screens: the Universe map zoomed into the Sacred Timeline, Avengers: Endgame open in a bottom sheet over the map, and the Timeline as a single-column list.">
</p>
<p align="center"><sub><b>On a phone:</b> the map rearranges for portrait screens and supports pinch and pan, project details open in a bottom sheet, and the timeline becomes a single-column list.</sub></p>

<p align="center">
  <img src="docs/screenshots/09-loading-screen.webp" width="100%" alt="The loading screen: a glowing sphere with branching timeline strands, the title MCU Explorer above Monitoring the multiverse, and a list of start-up tasks with their real results, such as 141 projects, 18 universes, 239 links and map drawn, with a progress bar at 10 of 10 tasks and a Skip intro button.">
</p>
<p align="center"><sub><b>Loading screen:</b> every line is a real start-up task with its result; nothing is faked, and posters beyond the opening view never hold the site back.</sub></p>

## How it works

The site is a Next.js App Router application. All content comes from version-controlled JSON in [`data/`](data/), validated at build time.

- **Data model.** [`src/lib/schema.ts`](src/lib/schema.ts) defines projects, universes (with Earth designations and lineage), characters, connections, canon classifications, seasons, sources and the review queue as Zod schemas. Cross-references are checked when the dataset is built, so a bad id fails the build rather than the page.
- **Family trees.** [`src/lib/legacy-lineage.ts`](src/lib/legacy-lineage.ts) lays each family out in generation rows. Couples are kept side by side, and each row is placed with isotonic regression, so people never overlap and children sit under their parents. The same module answers ancestry, descendants and "how are these two related" questions, and tests check every family for overlaps and for relationships that cross continuities.
- **Graph.** [`src/lib/graph.ts`](src/lib/graph.ts) turns the dataset into the map. Each universe's projects are packed into a "galaxy" in story order. Galaxies are then arranged around the Sacred Timeline by region and orbit ([`graph-regions.ts`](src/lib/graph-regions.ts)), with a taller arrangement for portrait screens. The layout is deterministic, and spacing between universes is checked with real distances. [Cytoscape](https://js.cytoscape.org/) renders it ([`src/components/graph/`](src/components/graph/)). The server also draws an SVG overview of the same layout, so the map is visible before its script loads.
- **Watch orders.** [`src/lib/watch/plan.ts`](src/lib/watch/plan.ts) walks confirmed story links back from a goal and grades each prerequisite: Essential, Recommended or Optional. Fan theories are never followed.
- **Refresh pipeline.** [`src/lib/sync/`](src/lib/sync/) reads Wikipedia through the MediaWiki API. Episode lists and date-driven statuses update automatically. Curated facts are never overwritten: disagreements and newly listed titles go to [`data/review.json`](data/review.json) for review, and every change is logged with its previous value in [`data/history.json`](data/history.json).
- **Artwork.** [`src/lib/artwork.ts`](src/lib/artwork.ts) serves one central artwork library to every page, built by `pnpm artwork` and validated against a per-image review ([`docs/artwork-audit.md`](docs/artwork-audit.md)).
- **Optional database.** With `DATA_SOURCE=db`, the same data is read from Postgres (Drizzle ORM) with full-text search.

<details>
<summary><b>Where things live</b></summary>

```
data/                      Curated data: edit these to update the site
  projects/*.json          Projects (MCU films, MCU series, legacy, upcoming)
  universes.json           Universes, Earth designations, lineage between universes
  canon.json               Canon classification, reason and source per project
  connections.json         Story links, each with a type, confidence and source
  characters.json          Characters, appearances, relationships
  lineage.json             Family trees: people, families and relationships, one universe each
  spider-verse-earths.json Earths named in the Spider-Verse films
  seasons.json             Seasons and episodes (episodes kept current by the refresh)
  upcoming.json            Dates and production status: confirmed vs reported vs rumoured
  sources.json             Source registry with kind and last-checked date
  artwork.json             Artwork library: source, licence and verification per image
  history.json             Audit log of every change
  review.json              Review queue: conflicts, new-title candidates, unverified claims
src/app/                   Pages: universe map, timeline, projects, characters, Earths,
                           legacy & lineage, watch guide, upcoming, updates, sources, about;
                           API routes
src/components/            UI (graph/, timeline/, watch/, lineage/ and shared pieces)
src/lib/                   Schema, derivations, graph and timeline layout, watch planning,
                           artwork library, refresh pipeline (sync/), database layer (db/)
scripts/                   Refresh, artwork pipeline, data audit, dated data migrations
docs/                      Research and artwork audits, screenshots
scripts/trailer/           Records and edits the trailer from the real site
tests/ · e2e/              Vitest unit tests · Playwright tests (desktop and mobile)
```

</details>

## Tech stack

[Next.js 16](https://nextjs.org/) (App Router, Turbopack) · React 19 · TypeScript (strict) · [Tailwind CSS 4](https://tailwindcss.com/) · [Cytoscape.js](https://js.cytoscape.org/) and d3-force for the map · Zod · TanStack Query · Motion · Lucide icons · Drizzle ORM with Postgres (optional) · sharp for the artwork pipeline · Vitest and Playwright for tests · deployed on Vercel.

## Getting started

**Prerequisites:** Node.js (current LTS) and [pnpm](https://pnpm.io/). The repository pins `pnpm@12.18.0` through `packageManager`.

```bash
git clone https://github.com/devnixbyte/mcu-explorer.git
cd mcu-explorer
pnpm install
pnpm dev            # http://localhost:3000
```

No configuration is needed: data comes from `data/`, and artwork is served from the local library in `public/artwork/`. Optional settings go in `.env.local` (see [`.env.example`](.env.example)):

| Variable                          | What it enables                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TMDB_API_KEY`                    | Lets `pnpm streaming` add verified, per-country availability (TMDB's JustWatch data); actor portraits; lets `pnpm artwork` fill missing posters and add backdrops. Server-side only. |
| `DATABASE_URL` + `DATA_SOURCE=db` | Read from Postgres/Supabase instead of JSON, with full-text search. Run `pnpm db:seed` first.                                                                                        |
| `CRON_SECRET` / `REFRESH_TOKEN`   | Protects `POST /api/refresh` in production.                                                                                                                                          |

**Production build**

```bash
pnpm build
pnpm start          # serves the production build on http://localhost:3000
```

**Useful commands**

| Command                                        | What it does                                                                                                                                    |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`                                    | Unit tests: data integrity, research facts, layout, watch planning, artwork library, refresh pipeline (offline) and the Postgres layer (PGlite) |
| `pnpm test:e2e`                                | Playwright tests on desktop and a mobile (Pixel 7) viewport                                                                                     |
| `pnpm lint` · `pnpm typecheck` · `pnpm format` | ESLint, TypeScript, Prettier                                                                                                                    |
| `pnpm sync`                                    | Refresh from the references: episode lists, release statuses, fact checks, new-title detection, artwork health                                  |
| `pnpm streaming` · `--check-links`             | Refresh the streaming database: Wikidata title links, plus regional availability with a TMDB key · also check each title link once              |
| `pnpm data:audit`                              | Database completeness statistics (add `--ref=<commit>` for an earlier state)                                                                    |
| `pnpm artwork` · `pnpm artwork:check`          | Resolve, download and validate artwork · also check every source URL                                                                            |
| `pnpm db:generate` · `pnpm db:seed`            | Generate SQL migrations · load the JSON into Postgres                                                                                           |

## Keeping the data current

A scheduled workflow ([`.github/workflows/refresh.yml`](.github/workflows/refresh.yml)) runs `pnpm sync` daily and opens a pull request, so a person reviews every change before it goes live. With a database, [`vercel.json`](vercel.json) schedules `/api/refresh` instead. Larger research updates are applied as dated, logged migrations in [`scripts/migrations/`](scripts/migrations/) and summarised in [`docs/`](docs/), for example [`data-sync-2026-11-27.md`](docs/data-sync-2026-11-27.md).

To add a project: add it to a file in `data/projects/`, classify it in `data/canon.json`, connect it in `data/connections.json` (each link needs a confidence and a source), and for a series list its seasons in `data/seasons.json`. `pnpm test` names any reference you missed; no component changes are needed.

## Data sources and credits

- **Reference data:** [Wikipedia](https://en.wikipedia.org/) via the MediaWiki API: release dates, runtimes, credits and episode lists, checked automatically. Wikipedia text is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Official sources:** Marvel.com, Disney and studio announcements, cited by hand in [`data/sources.json`](data/sources.json) (Marvel.com does not allow automated access, so these are curated rather than fetched).
- **Press and reference:** trade and entertainment press for production news, and the Marvel Database (Fandom) as a community reference for some Earth designations. These are labelled as such, never as official confirmation.
- **Posters:** official promotional artwork from English Wikipedia (fair use, for each project's own article) and Marvel.com's own title cards where Wikipedia has none. Each image's source and licence are recorded in [`data/artwork.json`](data/artwork.json) and credited on its project page.
- **Actor portraits:** Wikipedia/Wikimedia Commons lead images.
- **Character pictures in the family trees:** the lead image of each character's page on the fan wiki for that continuity: the Marvel Cinematic Universe Wiki, X-Men Movies Wiki, Spider-Man Films Wiki, Spider-Verse Wiki and Marvel Database (Fandom). They are used for identification under fair use, and each is credited and linked in the character's details panel.
- [Wikidata](https://www.wikidata.org/) (CC0) for each streaming service's own title page.
- **Optional:** [TMDB](https://www.themoviedb.org/), when a key is configured, for streaming availability (data by [JustWatch](https://www.justwatch.com/)), portraits and backdrops. _This product uses the TMDB API but is not endorsed or certified by TMDB._

All film and series titles, characters, posters and logos are the property of their respective owners (Marvel Studios, Disney, Sony Pictures, 20th Century Studios and others). Posters appear here only to identify the works they belong to.

## Contributing

Corrections to the data are the most valuable contribution, especially with a source.

1. Fork the repository and create a branch.
2. Edit the JSON in `data/`, citing a source for every new fact, classification or connection.
3. Run `pnpm test` (and `pnpm test:e2e` for interface changes), `pnpm lint` and `pnpm typecheck`.
4. Open a pull request explaining what changed and where it comes from.

Please keep fan theories out of confirmed fields: the data model has a place for them, clearly labelled.

## License

This repository does not include a license yet, so no reuse rights are granted beyond what GitHub's terms allow. The third-party artwork and data described above remain subject to their own terms.

## Disclaimer

MCU Explorer is an unofficial, non-commercial fan project made by **devnix**. It is not affiliated with, endorsed by or sponsored by Marvel Studios, The Walt Disney Company, Sony Pictures or any other rights holder.
