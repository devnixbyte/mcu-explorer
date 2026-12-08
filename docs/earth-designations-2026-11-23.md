# Earth designation audit — 23 November 2026

Applied by `scripts/migrations/2026-11-23-earth-designations.mts`; every change is in
`data/history.json` (ids `earth-0001`…), open questions are in the review queue (`data/review.json`,
"unverified"). The live table is the **Universe designation archive** at `/universes`.

## Method

- Sources were ranked as asked: official Marvel/Disney/Sony material first, then on-screen use,
  then reliable reporting as supporting evidence. Fan wikis and fan databases were never treated as
  confirmation; numbers found only there are kept as *unconfirmed* alternates, never as a primary.
- Four designation types are kept apart: **on-screen**, **official publication**, **comics only**
  and **unconfirmed**. A handbook (comics-reference) number is not assumed to be the studio's
  on-screen number, and vice versa.
- Verification states: **inspected** (the official source itself was read), **corroborated** (in a
  film or print handbook our tools cannot read, and reported consistently by reliable sources),
  **unverified**.
- Limits: marvel.com returned HTTP 403 to our tools and dk.com rate-limited them, so no marvel.com
  or DK page could be read. Films cannot be inspected, so on-screen designations are at most
  *corroborated*.

## Results

| | |
|---|---|
| Universes audited | 15 |
| Universes with an official Earth number (primary) | 6 |
| Designation records shown on screen | 5 (Earth-616, Earth-199999 in Across the Spider-Verse, Earth-10005, Earth-688, Earth-1610) |
| Designation records from official publications | 4 (Earth-199999 handbook, Earth-616 timeline book — unverified, Earth-828, Earth-92131) |
| Comics-only designations | 0 (none of the universes here has its own comics-continuity number) |
| Unconfirmed numbers (kept as alternates only) | 2 (Earth-96283, Earth-120703) |
| Universes with no confirmed designation | 9 |
| Previously incorrect assignments corrected | 0 numbers were wrong. The free-text `designation` field mixed numbers with descriptions (e.g. "Earth-1610 and beyond", "Tobey Maguire's Peter Parker"); it is now `tagline`, and numbers live only in the structured `earth` record. |

### Universes with an official number

| Universe | Primary | Type | Verification | Where it appears | Sources |
|---|---|---|---|---|---|
| Sacred Timeline (MCU) | **Earth-616** | On screen | Corroborated | Doctor Strange in the Multiverse of Madness (2022): the Earth-838 Christine Palmer names Strange's reality Earth-616 | [Wikipedia: Multiverse (MCU)](https://en.wikipedia.org/wiki/Multiverse_(Marvel_Cinematic_Universe)), [/Film](https://www.slashfilm.com/855101/doctor-strange-in-the-multiverse-of-madness-finally-gives-the-mcu-an-official-designation), [Inverse](https://www.inverse.com/entertainment/marvel-earth-616-earth-838-doctor-strange-2) |
| Fantastic Four universe | **Earth-828** | Official publication | Inspected | D23 (The Walt Disney Company), 24 July 2025: "In this alternate universe — Earth-828, to be precise"; also given by director Matt Shakman | [D23](https://d23.com/the-fantastic-four-first-steps-cast-talks-putting-their-whole-hearts-into-marvel-studios-cosmic-action-adventure/), [ComicBookMovie.com](https://comicbookmovie.com/fantastic-four/the-fantastic-four-director-reveals-designation-of-first-steps-earth-four-new-villains-confirmed-a222704) |
| Fox X-Men universe | **Earth-10005** | On screen | Corroborated | Deadpool & Wolverine (2024): the TVA's designation for Wade's home reality | [Wikipedia: Multiverse (MCU)](https://en.wikipedia.org/wiki/Multiverse_(Marvel_Cinematic_Universe)), [GamesRadar+](https://www.gamesradar.com/entertainment/marvel-movies/is-deadpool-and-wolverine-part-of-the-mcu), [Inverse](https://www.inverse.com/entertainment/deadpool-and-wolverine-earth-10005-x-men-explained) |
| Sony's Spider-Man Universe | **Earth-688** | On screen | Corroborated | Spider-Man: Across the Spider-Verse (2023): the Spot's visit to Eddie Brock's world | [Wikipedia: Multiverse (MCU)](https://en.wikipedia.org/wiki/Multiverse_(Marvel_Cinematic_Universe)), [GamesRadar+](https://www.gamesradar.com/spider-man-across-the-spider-verse-alternate-worlds) |
| Spider-Verse (animated) | **Earth-1610** | On screen | Corroborated | Spider-Man: Across the Spider-Verse (2023): Miles Morales's home dimension | [GamesRadar+](https://www.gamesradar.com/spider-man-across-the-spider-verse-alternate-worlds) |
| X-Men animated continuity | **Earth-92131** | Official publication | Corroborated | Official Handbook of the Marvel Universe A to Z, Vol. 5 (hardcover, 2008), for X-Men: The Animated Series; not separately confirmed for X-Men '97 | [Wikipedia: X-Men: The Animated Series](https://en.wikipedia.org/wiki/X-Men:_The_Animated_Series) |

### Alternate designations (kept separate, never merged)

| Universe | Number | Type | Verification | Note |
|---|---|---|---|---|
| Sacred Timeline | Earth-199999 | Official publication | Corroborated | Official Handbook of the Marvel Universe A to Z, Vol. 5 (2008); the comics-reference designation that predates the on-screen Earth-616 |
| Sacred Timeline | Earth-199999 | On screen | Corroborated | Across the Spider-Verse (Sony): Miguel O'Hara's line; co-director Kemp Powers called it a meta gag |
| Sacred Timeline | Earth-616 | Official publication | Unverified | The MCU: An Official Timeline (DK, 2023) is reported to use it; the book's page could not be read |
| Raimi Spider-Man universe | Earth-96283 | Unconfirmed | Unverified | Fan databases and press repeating them; Wikipedia lists the reality as unnamed |
| Webb Spider-Man universe | Earth-120703 | Unconfirmed | Unverified | Same |

### No confirmed designation

Time Variance Authority (outside time; TVA branch identifiers are not Earth numbers), What If
realities, Raimi and Webb Spider-Man universes, Friendly Neighborhood timeline, Marvel Television
(grouping), Standalone continuities (grouping), Spider-Noir world (the series' own reality is
unnumbered; the comics character's numbered reality is not assumed to be it), Not yet placed
(holding bucket).

Earth-838, Earth-42 and similar realities appear in the films but have no projects of their own in
the explorer's data, so no universe record was created for them.
