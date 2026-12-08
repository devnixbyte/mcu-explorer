# MCU Universe Explorer — research audit

Research cut-off: **14 November 2026**. Generated from the data on November 13, 2026 by `pnpm audit-report`.

## Summary

- **141 projects** (123 retained, 18 added), **74 seasons**, **720 episodes**, **62 characters**, **252 relationships**.
- Automated reference check: 136 projects checked on November 13, 2026; 310 facts matched, 0 differ.
- 247 changes recorded by the audit, 113 by automated refreshes. Open review items: 0 conflicts, 6 new-title candidates, 6 unverified claims.

### Method

1. Every existing project was matched to its English Wikipedia article and checked automatically (release date, runtime, director credit, episode count) through the MediaWiki API.
2. The current slate was researched in trade and entertainment press (Variety, Deadline, GamesRadar+, TheWrap and others), cross-checked against the reference articles that cite official announcements.
3. Marvel.com, the first-priority source, refuses automated clients (HTTP 403), so official pages are cited by hand rather than machine-checked. Claims that rest only on secondary sources are marked as such and listed below.
4. Every change was written to `data/history.json` with its previous value, new value and source.

## 1. Existing projects retained

All 123 projects in the previous database were kept; none were removed. Their current status:

- **Released** (80): Iron Man, The Incredible Hulk, Iron Man 2, Thor, Captain America: The First Avenger, The Avengers, Iron Man 3, Thor: The Dark World, Captain America: The Winter Soldier, Guardians of the Galaxy, Avengers: Age of Ultron, Ant-Man, Captain America: Civil War, Doctor Strange, Guardians of the Galaxy Vol. 2, Spider-Man: Homecoming, Thor: Ragnarok, Black Panther, Avengers: Infinity War, Ant-Man and the Wasp, Captain Marvel, Avengers: Endgame, Spider-Man: Far From Home, Black Widow, Shang-Chi and the Legend of the Ten Rings, Eternals, Spider-Man: No Way Home, Doctor Strange in the Multiverse of Madness, Thor: Love and Thunder, Black Panther: Wakanda Forever, Ant-Man and the Wasp: Quantumania, Guardians of the Galaxy Vol. 3, The Marvels, Deadpool & Wolverine, Captain America: Brave New World, Thunderbolts*, The Fantastic Four: First Steps, Spider-Man: Brand New Day, Werewolf by Night, The Guardians of the Galaxy Holiday Special, The Punisher: One Last Kill, X-Men, X2: X-Men United, X-Men: The Last Stand, X-Men Origins: Wolverine, X-Men: First Class, The Wolverine, X-Men: Days of Future Past, X-Men: Apocalypse, Dark Phoenix, Deadpool, Deadpool 2, Logan, The New Mutants, Spider-Man, Spider-Man 2, Spider-Man 3, The Amazing Spider-Man, The Amazing Spider-Man 2, Venom, Venom: Let There Be Carnage, Venom: The Last Dance, Morbius, Madame Web, Kraven the Hunter, Spider-Man: Into the Spider-Verse, Spider-Man: Across the Spider-Verse, Blade, Blade II, Blade: Trinity, Daredevil, Elektra, Hulk, Ghost Rider, Ghost Rider: Spirit of Vengeance, The Punisher, Punisher: War Zone, Fantastic Four, Fantastic Four: Rise of the Silver Surfer, Fantastic Four
- **Completed** (33): WandaVision, The Falcon and the Winter Soldier, Loki, What If...?, Hawkeye, Moon Knight, Ms. Marvel, She-Hulk: Attorney at Law, Secret Invasion, Echo, Agatha All Along, Daredevil: Born Again, Ironheart, Wonder Man, VisionQuest, I Am Groot, Eyes of Wakanda, Marvel Zombies, Your Friendly Neighborhood Spider-Man, X-Men '97, Daredevil, Jessica Jones, Luke Cage, Iron Fist, The Defenders, The Punisher, Agents of S.H.I.E.L.D., Agent Carter, Inhumans, Runaways, Cloak & Dagger, Helstrom, X-Men: The Animated Series
- **Post-production** (2): Avengers: Doomsday, Daredevil: Born Again — Season 3
- **In development** (6): Avengers: Secret Wars, X-Men, Ghost Rider, Black Panther 3, Armor Wars, Untitled Shang-Chi sequel
- **In production** (2): Your Friendly Neighborhood Spider-Man — Season 2, Marvel Zombies: The Winter Soldier

## 2. New projects added

| Project | Type | Status | Release | Classification | Source |
| --- | --- | --- | --- | --- | --- |
| Avengers: Endgame Encore | movie | Released | September 25, 2026 | MCU Sacred Timeline · Officially confirmed | [ScreenCrush — What is Avengers: Endgame Encore?](https://screencrush.com/what-is-avengers-endgame-encore/) |
| The Consultant | short | Released | September 13, 2011 | MCU Sacred Timeline · Strongly supported | [Wikipedia — Marvel One-Shots](https://en.wikipedia.org/wiki/Marvel_One-Shots) |
| A Funny Thing Happened on the Way to Thor's Hammer | short | Released | October 25, 2011 | MCU Sacred Timeline · Strongly supported | [Wikipedia — Marvel One-Shots](https://en.wikipedia.org/wiki/Marvel_One-Shots) |
| Item 47 | short | Released | September 25, 2012 | MCU Sacred Timeline · Strongly supported | [Wikipedia — Marvel One-Shots](https://en.wikipedia.org/wiki/Marvel_One-Shots) |
| Agent Carter (One-Shot) | short | Released | September 3, 2013 | MCU Sacred Timeline · Strongly supported | [Wikipedia — Marvel One-Shots](https://en.wikipedia.org/wiki/Marvel_One-Shots) |
| All Hail the King | short | Released | February 4, 2014 | MCU Sacred Timeline · Strongly supported | [Wikipedia — Marvel One-Shots](https://en.wikipedia.org/wiki/Marvel_One-Shots) |
| Spider-Noir | series | Completed | May 25, 2026 | Other Marvel Continuity · Unconfirmed | [Wikipedia — Spider-Noir](https://en.wikipedia.org/wiki/Spider-Noir) |
| Legion | series | Completed | February 8, 2017 | Other Marvel Continuity · Unconfirmed | [Wikipedia — Legion (TV series)](https://en.wikipedia.org/wiki/Legion_(TV_series)) |
| The Gifted | series | Completed | October 2, 2017 | Other Marvel Continuity · Unconfirmed | [Wikipedia — The Gifted (American TV series)](https://en.wikipedia.org/wiki/The_Gifted_(American_TV_series)) |
| Spider-Man: Beyond the Spider-Verse | animated | Upcoming | June 18, 2027 | Spider-Verse Animated Continuity · Unconfirmed | [Wikipedia — Spider-Man: Beyond the Spider-Verse](https://en.wikipedia.org/wiki/Spider-Man%3A_Beyond_the_Spider-Verse) |
| X-Men '97 — Season 3 | animated | Post-production | 2027 | Other Marvel Continuity · Unconfirmed | [GamesRadar+ — X-Men '97 season 3 complete, season 4 in development](https://www.gamesradar.com/entertainment/marvel-movies/marvel-tv-head-confirms-x-men-97-season-3-is-complete-and-season-4-is-officially-in-development-with-scripts-already-underway/) |
| X-Men '97 — Season 4 | animated | In production | 2028 | Other Marvel Continuity · Unconfirmed | [GamesRadar+ — X-Men '97 season 3 complete, season 4 in development](https://www.gamesradar.com/entertainment/marvel-movies/marvel-tv-head-confirms-x-men-97-season-3-is-complete-and-season-4-is-officially-in-development-with-scripts-already-underway/) |
| Your Friendly Neighborhood Spider-Man — Season 3 | animated | In development | Release date not announced | MCU Alternate Timeline · Officially confirmed | [Wikipedia — List of Marvel Cinematic Universe television series](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_television_series) |
| Marvel Zombies: The Fist of Khonshu | animated | Upcoming | October 2028 | MCU Alternate Timeline · Officially confirmed | [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series)) |
| Marvel Zombies: The Last Guardian | animated | Upcoming | October 2029 | MCU Alternate Timeline · Officially confirmed | [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series)) |
| Zodiac | series | In development | 2028 | Canon Status Unclear · Unconfirmed | [Wikipedia — List of Marvel Cinematic Universe television series](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_television_series) |
| Nova (untitled film) | movie | In development | Release date not announced | Canon Status Unclear · Unconfirmed | [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films) |
| Blade (Marvel Studios) | movie | Cancelled | Release date not announced | Canon Status Unclear · Unconfirmed | [GamesRadar+ — Mahershala Ali on Marvel not going ahead with Blade](https://www.gamesradar.com/entertainment/marvel-movies/mahershala-ali-blames-marvel-for-not-going-ahead-with-mcu-blade-reboot-if-they-wanted-to-do-the-movie-we-wouldve-done-the-movie/) |

## 3. Incorrect information corrected

- **Iron Man 2** — runtime: `"124 min"` → `"125 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [Iron Man 2](https://en.wikipedia.org/wiki/Iron_Man_2)
- **Thor** — runtime: `"115 min"` → `"114 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [Thor (film)](https://en.wikipedia.org/wiki/Thor_(film))
- **Guardians of the Galaxy** — runtime: `"121 min"` → `"122 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [Guardians of the Galaxy (film)](https://en.wikipedia.org/wiki/Guardians_of_the_Galaxy_(film))
- **Ant-Man and the Wasp: Quantumania** — runtime: `"125 min"` → `"124 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [Ant-Man and the Wasp: Quantumania](https://en.wikipedia.org/wiki/Ant-Man_and_the_Wasp%3A_Quantumania)
- **The Fantastic Four: First Steps** — runtime: `"115 min"` → `"114 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [The Fantastic Four: First Steps](https://en.wikipedia.org/wiki/The_Fantastic_Four%3A_First_Steps)
- **The Guardians of the Galaxy Holiday Special** — runtime: `"44 min"` → `"42 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [The Guardians of the Galaxy Holiday Special](https://en.wikipedia.org/wiki/The_Guardians_of_the_Galaxy_Holiday_Special)
- **The Punisher: One Last Kill** — runtime: `"About 50 min"` → `"51 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [The Punisher: One Last Kill](https://en.wikipedia.org/wiki/The_Punisher%3A_One_Last_Kill)
- **X2: X-Men United** — runtime: `"134 min"` → `"133 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [X2 (film)](https://en.wikipedia.org/wiki/X2_(film))
- **X-Men: First Class** — runtime: `"131 min"` → `"132 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [X-Men: First Class](https://en.wikipedia.org/wiki/X-Men%3A_First_Class)
- **X-Men: Days of Future Past** — runtime: `"132 min"` → `"131 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [X-Men: Days of Future Past](https://en.wikipedia.org/wiki/X-Men%3A_Days_of_Future_Past)
- **Ghost Rider: Spirit of Vengeance** — runtime: `"96 min"` → `"95 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [Ghost Rider: Spirit of Vengeance](https://en.wikipedia.org/wiki/Ghost_Rider%3A_Spirit_of_Vengeance)
- **The Punisher** — runtime: `"124 min"` → `"123 min"`. Corrected to the runtime listed by the reference; the previous value was unsourced. [The Punisher (2004 film)](https://en.wikipedia.org/wiki/The_Punisher_(2004_film))
- **Avengers: Doomsday** — statusNote: `null` → `"Filming ran April–September 2025"`. Production stage and earlier announced dates from the reference. [Wikipedia — Avengers: Doomsday](https://en.wikipedia.org/wiki/Avengers:_Doomsday)
- **Avengers: Doomsday** — writers: `[]` → `["Stephen McFeely","Michael Waldron"]`. Production stage and earlier announced dates from the reference. [Wikipedia — Avengers: Doomsday](https://en.wikipedia.org/wiki/Avengers:_Doomsday)
- **Avengers: Doomsday** — sources: `[]` → `["doomsday-wiki","doomsday-trailer"]`. Production stage and earlier announced dates from the reference. [Wikipedia — Avengers: Doomsday](https://en.wikipedia.org/wiki/Avengers:_Doomsday)
- **Avengers: Doomsday** — dateHistory: `[]` → `[{"date":"2025-05-02","source":"doomsday-wiki"},{"date":"2026-05-01","source":"doomsday-wiki"}]`. Production stage and earlier announced dates from the reference. [Wikipedia — Avengers: Doomsday](https://en.wikipedia.org/wiki/Avengers:_Doomsday)
- **Avengers: Secret Wars** — statusNote: `null` → `"Pre-production; filming expected to begin in late 2026 at Pinewood Studios. Reports conflict on whether it has started."`. Production stage set from the Phase Six reference; filming start unconfirmed. [Wikipedia — Marvel Cinematic Universe: Phase Six](https://en.wikipedia.org/wiki/Marvel_Cinematic_Universe%3A_Phase_Six)
- **Avengers: Secret Wars** — writers: `[]` → `["Michael Waldron","Stephen McFeely","Chris McKenna","Erik Sommers"]`. Production stage set from the Phase Six reference; filming start unconfirmed. [Wikipedia — Marvel Cinematic Universe: Phase Six](https://en.wikipedia.org/wiki/Marvel_Cinematic_Universe%3A_Phase_Six)
- **Avengers: Secret Wars** — sources: `[]` → `["phase-six-wiki","secret-wars-gamesradar"]`. Production stage set from the Phase Six reference; filming start unconfirmed. [Wikipedia — Marvel Cinematic Universe: Phase Six](https://en.wikipedia.org/wiki/Marvel_Cinematic_Universe%3A_Phase_Six)
- **Daredevil: Born Again — Season 3** — statusNote: `null` → `"Final season; filmed March–July 2026"`. Confirmed as the final season, in post-production. [Wikipedia — Daredevil: Born Again season 3](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again_season_3)
- **Daredevil: Born Again — Season 3** — sources: `[]` → `["born-again-s3-wiki","born-again-final-tvguide"]`. Confirmed as the final season, in post-production. [Wikipedia — Daredevil: Born Again season 3](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again_season_3)
- **Daredevil: Born Again — Season 3** — showrunners: `[]` → `["Dario Scardapane"]`. Confirmed as the final season, in post-production. [Wikipedia — Daredevil: Born Again season 3](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again_season_3)
- **Your Friendly Neighborhood Spider-Man — Season 2** — sources: `[]` → `["yfnsm-s2-wiki","nycc-2026-looper"]` [Wikipedia — Your Friendly Neighborhood Spider-Man season 2](https://en.wikipedia.org/wiki/Your_Friendly_Neighborhood_Spider-Man_season_2)
- **Your Friendly Neighborhood Spider-Man — Season 2** — showrunners: `[]` → `["Jeff Trammell"]` [Wikipedia — Your Friendly Neighborhood Spider-Man season 2](https://en.wikipedia.org/wiki/Your_Friendly_Neighborhood_Spider-Man_season_2)
- **Marvel Zombies: The Winter Soldier** — statusNote: `null` → `"Two-part special"`. Production on the Marvel Zombies continuation had begun by April 2026. [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series))
- **Marvel Zombies: The Winter Soldier** — sources: `[]` → `["marvel-zombies-wiki","nycc-2026-looper"]`. Production on the Marvel Zombies continuation had begun by April 2026. [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series))
- **Marvel Zombies: The Winter Soldier** — directors: `[]` → `["Bryan Andrews"]`. Production on the Marvel Zombies continuation had begun by April 2026. [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series))
- **X-Men** — statusNote: `null` → `"Pre-production"`. Universe not established: Kevin Feige has said the film follows the MCU's reset in Secret Wars. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **X-Men** — universe: `"earth-616"` → `"unassigned"`. Universe not established: Kevin Feige has said the film follows the MCU's reset in Secret Wars. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **X-Men** — writers: `[]` → `["Michael Lesslie","Joanna Calo","Lee Sung Jin"]`. Universe not established: Kevin Feige has said the film follows the MCU's reset in Secret Wars. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **X-Men** — sources: `[]` → `["films-wiki","d23-2026-thedirect"]`. Universe not established: Kevin Feige has said the film follows the MCU's reset in Secret Wars. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Ghost Rider** — statusNote: `null` → `"Filming expected to begin in 2027 in New York"`. Universe not established for the new Ghost Rider film. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Ghost Rider** — universe: `"earth-616"` → `"unassigned"`. Universe not established for the new Ghost Rider film. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Ghost Rider** — writers: `[]` → `["Jonathan Tropper"]`. Universe not established for the new Ghost Rider film. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Ghost Rider** — sources: `[]` → `["films-wiki","slate-2028"]`. Universe not established for the new Ghost Rider film. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Black Panther 3** — sources: `[]` → `["bp3-marvel","films-wiki"]`. Casting announced at SDCC 2026. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Black Panther 3** — cast: `[]` → `[["David Jonsson","T'Challa II / Toussaint (adult)"]]`. Casting announced at SDCC 2026. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Armor Wars** — statusNote: `null` → `"Development slowed by February 2025"` [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Armor Wars** — writers: `[]` → `["Yassir Lester"]` [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Armor Wars** — sources: `[]` → `["films-wiki"]` [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Untitled Shang-Chi sequel** — writers: `[]` → `["Destin Daniel Cretton","David Callaham"]` [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **Untitled Shang-Chi sequel** — sources: `[]` → `["films-wiki"]` [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- **VisionQuest** — showrunners: `[]` → `["Terry Matalas"]` [VisionQuest](https://en.wikipedia.org/wiki/VisionQuest)
- **Wonder Man** — showrunners: `[]` → `["Andrew Guest"]` [Wonder Man (TV series)](https://en.wikipedia.org/wiki/Wonder_Man_(TV_series))
- **Daredevil: Born Again** — showrunners: `[]` → `["Dario Scardapane"]` [Daredevil: Born Again](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again)
- **Agatha All Along** — showrunners: `[]` → `["Jac Schaeffer"]` [Agatha All Along](https://en.wikipedia.org/wiki/Agatha_All_Along)
- **Your Friendly Neighborhood Spider-Man** — showrunners: `[]` → `["Jeff Trammell"]` [Your Friendly Neighborhood Spider-Man](https://en.wikipedia.org/wiki/Your_Friendly_Neighborhood_Spider-Man)
- **Marvel Zombies** — showrunners: `[]` → `["Bryan Andrews"]` [Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series))
- **Eyes of Wakanda** — showrunners: `[]` → `["Todd Harris"]` [Eyes of Wakanda](https://en.wikipedia.org/wiki/Eyes_of_Wakanda)
- **Avengers: Doomsday** — confirmedCast: `null` → `"Added Alan Cumming, Rebecca Romijn, Hannah John-Kamen, Tenoch Huerta Mejía, Mabel Cadena, Alex Livinalli"`. Listed in the film's main cast section. [Wikipedia — Avengers: Doomsday](https://en.wikipedia.org/wiki/Avengers:_Doomsday)
- **Daredevil: Born Again — Season 3** — window: `"March 2027"` → `"2027"`. March 2027 was an inference, not an announcement. [Wikipedia — Daredevil: Born Again season 3](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again_season_3)
- **Jessica Jones** — upcoming: `null` → `"daredevil-born-again-s3"` [Wikipedia — Daredevil: Born Again season 3](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again_season_3)
- **Luke Cage** — upcoming: `null` → `"daredevil-born-again-s3"` [Wikipedia — Daredevil: Born Again season 3](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again_season_3)
- **phil-coulson** — appearances: `null` → `["the-consultant","a-funny-thing-thors-hammer"]` [Wikipedia — Marvel One-Shots](https://en.wikipedia.org/wiki/Marvel_One-Shots)
- **peggy-carter** — appearances: `null` → `["agent-carter-one-shot"]` [Wikipedia — Marvel One-Shots](https://en.wikipedia.org/wiki/Marvel_One-Shots)
- **Avengers: Doomsday** — status: upcoming → post-production. Production stage and earlier announced dates from the reference.
- **Avengers: Secret Wars** — status: upcoming → in-development. Production stage set from the Phase Six reference; filming start unconfirmed.
- **Daredevil: Born Again — Season 3** — status: upcoming → post-production. Confirmed as the final season, in post-production.
- **Your Friendly Neighborhood Spider-Man — Season 2** — status: upcoming → in-production
- **Marvel Zombies: The Winter Soldier** — status: upcoming → in-production. Production on the Marvel Zombies continuation had begun by April 2026.
- **X-Men** — status: upcoming → in-development. Universe not established: Kevin Feige has said the film follows the MCU's reset in Secret Wars.
- **Ghost Rider** — status: upcoming → in-development. Universe not established for the new Ghost Rider film.
- **Black Panther 3** — status: upcoming → in-development. Casting announced at SDCC 2026.
- **Armor Wars** — status: upcoming → in-development
- **Untitled Shang-Chi sequel** — status: upcoming → in-development

Canon model: all 141 classifications moved from six canon categories to a continuity classification plus a confidence level. Notable reclassifications:

- Announced Marvel Studios films whose universe is not established (X-Men, Ghost Rider, Nova, Zodiac, Blade) are now *Canon Status Unclear*, not assumed MCU canon.
- Sony's Madame Web and Kraven the Hunter: *Sony Spider-Man Universe · Unconfirmed* (no on-screen MCU link), while the Venom films and Morbius are *Officially connected*.
- Legacy films whose characters appear in Deadpool & Wolverine's Void (Blade, Elektra, Fantastic Four 2005) are *Officially connected*; other legacy films are *Unconfirmed*.

## 4. Series marked completed

Statuses were derived from imported episode lists: a series is completed only when every announced episode has aired.

- WandaVision — 1 season, 9 episodes, last aired March 5, 2021
- The Falcon and the Winter Soldier — 1 season, 6 episodes, last aired April 23, 2021
- Loki — 2 seasons, 12 episodes, last aired November 9, 2023
- What If...? — 3 seasons, 26 episodes, last aired December 29, 2024
- Hawkeye — 1 season, 6 episodes, last aired December 22, 2021
- Moon Knight — 1 season, 6 episodes, last aired May 4, 2022
- Ms. Marvel — 1 season, 6 episodes, last aired July 13, 2022
- She-Hulk: Attorney at Law — 1 season, 9 episodes, last aired October 13, 2022
- Secret Invasion — 1 season, 6 episodes, last aired July 26, 2023
- Echo — 1 season, 5 episodes, last aired January 9, 2024
- Agatha All Along — 1 season, 9 episodes, last aired October 30, 2024
- Daredevil: Born Again — 2 seasons, 17 episodes, last aired May 5, 2026
- Ironheart — 1 season, 6 episodes, last aired July 1, 2025
- Wonder Man — 1 season, 8 episodes, last aired January 27, 2026
- VisionQuest — 1 season, 8 episodes, last aired November 10, 2026
- I Am Groot — 2 seasons, 10 episodes, last aired September 6, 2023
- Eyes of Wakanda — 1 season, 4 episodes, last aired August 1, 2025
- Marvel Zombies — 1 season, 4 episodes, last aired September 24, 2025
- Your Friendly Neighborhood Spider-Man — 1 season, 10 episodes, last aired February 19, 2025
- X-Men '97 — 2 seasons, 19 episodes, last aired August 12, 2026
- Daredevil — 3 seasons, 39 episodes, last aired October 19, 2018
- Jessica Jones — 3 seasons, 39 episodes, last aired June 14, 2019
- Luke Cage — 2 seasons, 26 episodes, last aired June 22, 2018
- Iron Fist — 2 seasons, 23 episodes, last aired September 7, 2018
- The Defenders — 1 season, 8 episodes, last aired August 18, 2017
- The Punisher — 2 seasons, 26 episodes, last aired January 18, 2019
- Agents of S.H.I.E.L.D. — 7 seasons, 136 episodes, last aired August 12, 2020
- Agent Carter — 2 seasons, 18 episodes, last aired March 1, 2016
- Inhumans — 1 season, 8 episodes, last aired November 10, 2017
- Runaways — 3 seasons, 33 episodes, last aired December 13, 2019
- Cloak & Dagger — 2 seasons, 20 episodes, last aired May 30, 2019
- Helstrom — 1 season, 10 episodes, last aired October 16, 2020
- X-Men: The Animated Series — 5 seasons, 76 episodes, last aired September 20, 1997
- Spider-Noir — 1 season, 8 episodes, last aired May 25, 2026
- Legion — 3 seasons, 27 episodes, last aired August 12, 2019
- The Gifted — 2 seasons, 29 episodes, last aired February 26, 2019

VisionQuest: 8 of 8 episodes released; the finale, "Forever", aired November 10, 2026 at 6 p.m. Pacific (11 November in India). Status: completed. Part 3 of the WandaVision trilogy.

## 5. Upcoming projects

| Project | Status | Release | Production | Sources |
| --- | --- | --- | --- | --- |
| Avengers: Doomsday | Post-production | December 18, 2026 | Post-production. Filming ran from April to September 2025 at Pinewood Studios. | [Wikipedia — Avengers: Doomsday](https://en.wikipedia.org/wiki/Avengers:_Doomsday), [Disney+ — Avengers: Doomsday: release date, trailer, cast](https://www.disneyplus.com/explore/articles/avengers-doomsday), [Deadline — Avengers: Doomsday trailer (July 2026)](https://deadline.com/2026/07/avengers-doomsday-trailer-mcu-doctor-doom-1236998304/), [The Direct — Marvel Studios' D23 2026 live updates](https://thedirect.com/article/marvel-studios-d23-disney-2026-live-updates-mcu-x-men-visionquest) |
| Your Friendly Neighborhood Spider-Man — Season 2 | In production | January 13, 2027 | In production. | [Wikipedia — Your Friendly Neighborhood Spider-Man season 2](https://en.wikipedia.org/wiki/Your_Friendly_Neighborhood_Spider-Man_season_2), [Looper — Marvel's NYCC 2026 television and animation panel](https://www.looper.com/2280153/marvel-television-animation-panel-nycc-2026-live-updates/) |
| Daredevil: Born Again — Season 3 | Post-production | 2027 | Post-production. The third and final season was filmed March–July 2026. | [Wikipedia — Daredevil: Born Again season 3](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again_season_3), [TV Guide — Daredevil: Born Again season 3 release date, cast](https://www.tvguide.com/news/daredevil-born-again-season-3-release-date-cast-trailer/) |
| Marvel Zombies: The Winter Soldier | In production | October 2027 | In production as a two-part special. | [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series)), [Looper — Marvel's NYCC 2026 television and animation panel](https://www.looper.com/2280153/marvel-television-animation-panel-nycc-2026-live-updates/) |
| Avengers: Secret Wars | In development | December 17, 2027 | Pre-production. Filming was expected to begin in late 2026 at Pinewood Studios and last about six months. | [Wikipedia — Marvel Cinematic Universe: Phase Six](https://en.wikipedia.org/wiki/Marvel_Cinematic_Universe%3A_Phase_Six), [GamesRadar+ — The Russo brothers on when Secret Wars starts filming](https://www.gamesradar.com/entertainment/marvel-movies/the-russo-brothers-are-starting-to-sweat-over-how-soon-avengers-secret-wars-starts-filming/), [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films) |
| X-Men | In development | May 5, 2028 | Pre-production. Writers Michael Lesslie, then Joanna Calo and Lee Sung Jin. | [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films), [The Direct — Marvel Studios' D23 2026 live updates](https://thedirect.com/article/marvel-studios-d23-disney-2026-live-updates-mcu-x-men-visionquest), [The Source — Marvel sets 2028 slate: X-Men, Ghost Rider, Black Panther 3](https://thesource.com/2026/08/18/marvel-sets-ambitious-2028-slate-with-x-men-ghost-rider-reboot-and-black-panther-3/) |
| Ghost Rider | In development | July 28, 2028 | In development. Filming is expected to begin in 2027 in New York. | [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films), [The Source — Marvel sets 2028 slate: X-Men, Ghost Rider, Black Panther 3](https://thesource.com/2026/08/18/marvel-sets-ambitious-2028-slate-with-x-men-ghost-rider-reboot-and-black-panther-3/) |
| Black Panther 3 | In development | December 15, 2028 | In development; Ryan Coogler confirmed it as his next film in November 2025. | [Marvel.com — Black Panther 3](https://www.marvel.com/movies/black-panther-3), [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films), [The Source — Marvel sets 2028 slate: X-Men, Ghost Rider, Black Panther 3](https://thesource.com/2026/08/18/marvel-sets-ambitious-2028-slate-with-x-men-ghost-rider-reboot-and-black-panther-3/) |
| Armor Wars | In development | Release date not announced | In development; producer Nate Moore said in February 2025 that work had slowed. | [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films) |
| Untitled Shang-Chi sequel | In development | Release date not announced | In development; Destin Daniel Cretton said in June 2026 it was still being developed. | [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films) |
| Spider-Man: Beyond the Spider-Verse *(new)* | Upcoming | June 18, 2027 | Dated by Sony; production stage not verified. | [Wikipedia — Spider-Man: Beyond the Spider-Verse](https://en.wikipedia.org/wiki/Spider-Man%3A_Beyond_the_Spider-Verse), [TheWrap — Beyond the Spider-Verse gets June 2027 release date](https://www.thewrap.com/spider-man-beyond-the-spider-verse-gets-june-2027-release-date) |
| X-Men '97 — Season 3 *(new)* | Post-production | 2027 | Complete, per Brad Winderbaum at SDCC 2026. | [GamesRadar+ — X-Men '97 season 3 complete, season 4 in development](https://www.gamesradar.com/entertainment/marvel-movies/marvel-tv-head-confirms-x-men-97-season-3-is-complete-and-season-4-is-officially-in-development-with-scripts-already-underway/), [Wikipedia — X-Men '97](https://en.wikipedia.org/wiki/X-Men_'97), [Looper — Marvel's NYCC 2026 television and animation panel](https://www.looper.com/2280153/marvel-television-animation-panel-nycc-2026-live-updates/) |
| X-Men '97 — Season 4 *(new)* | In production | 2028 | In production; scripts being written. | [GamesRadar+ — X-Men '97 season 3 complete, season 4 in development](https://www.gamesradar.com/entertainment/marvel-movies/marvel-tv-head-confirms-x-men-97-season-3-is-complete-and-season-4-is-officially-in-development-with-scripts-already-underway/) |
| Your Friendly Neighborhood Spider-Man — Season 3 *(new)* | In development | Release date not announced | In development, with Jeff Trammell returning; the studio plans yearly seasons. | [Wikipedia — List of Marvel Cinematic Universe television series](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_television_series) |
| Marvel Zombies: The Fist of Khonshu *(new)* | Upcoming | October 2028 | Announced at New York Comic Con 2026. | [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series)), [Looper — Marvel's NYCC 2026 television and animation panel](https://www.looper.com/2280153/marvel-television-animation-panel-nycc-2026-live-updates/) |
| Marvel Zombies: The Last Guardian *(new)* | Upcoming | October 2029 | Announced at New York Comic Con 2026. | [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series)), [Looper — Marvel's NYCC 2026 television and animation panel](https://www.looper.com/2280153/marvel-television-animation-panel-nycc-2026-live-updates/) |
| Zodiac *(new)* | In development | 2028 | In development; greenlit September 2026 and announced at New York Comic Con 2026. | [Wikipedia — List of Marvel Cinematic Universe television series](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_television_series), [NewsBytes — Marvel's Zodiac unveiled for 2028](https://www.newsbytesapp.com/news/entertainment/marvel-s-zodiac-unveiled-for-2028-release/story), [Looper — Marvel's NYCC 2026 television and animation panel](https://www.looper.com/2280153/marvel-television-animation-panel-nycc-2026-live-updates/) |
| Nova (untitled film) *(new)* | In development | Release date not announced | Early development; Michael Waldron was revealed in July 2026 to be writing. | [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films), [Nerdist — Marvel Television pauses Nova and two other series](https://nerdist.com/article/marvel-television-pauses-nova-horror-inc-strange-academy-development/) |
| Blade (Marvel Studios) *(new)* | Cancelled | Release date not announced | Cancelled in practice: removed from the calendar, with the producer and star saying in July 2026 it will not go ahead. | [GamesRadar+ — Mahershala Ali on Marvel not going ahead with Blade](https://www.gamesradar.com/entertainment/marvel-movies/mahershala-ali-blames-marvel-for-not-going-ahead-with-mcu-blade-reboot-if-they-wanted-to-do-the-movie-we-wouldve-done-the-movie/) |

Also reported but without enough verified detail for an entry:

- Next Deadpool film — Reported in early development; nothing announced by Marvel Studios.
- The Fantastic Four sequel — Reported in development since June 2025; not officially dated.
- Unnamed Marvel Studios release dates — Disney holds further untitled Marvel dates, including November 9, 2029.
- Your Friendly Neighborhood Spider-Man — Season 4 — Showrunner Jeff Trammell said in October 2026 that work had begun.
- X-Men '97 — Season 5 — Brad Winderbaum has said seasons 4 and 5 were being discussed; nothing announced.

## 6. Relationships added or corrected

- Avengers: Endgame → Avengers: Endgame Encore (continues): Re-release of Endgame with updated colour grading and four new scenes. [ScreenCrush — What is Avengers: Endgame Encore?](https://screencrush.com/what-is-avengers-endgame-encore/)
- Avengers: Endgame Encore → Avengers: Doomsday (sets-up): Its four new scenes connect directly to Avengers: Doomsday. [GamesRadar+ — Endgame Encore footage and its Doomsday connection](https://www.gamesradar.com/entertainment/marvel-movies/the-new-avengers-endgame-encore-footage-has-leaked-revealing-how-the-marvel-re-release-connects-to-avengers-doomsday/)
- The Incredible Hulk → The Consultant (references): Shows how Tony Stark came to visit General Ross in the film's closing scene. 
- Iron Man 2 → The Consultant (continues): Set after Iron Man 2, as S.H.I.E.L.D. builds the Avengers Initiative. 
- A Funny Thing Happened on the Way to Thor's Hammer → Thor (continues): Coulson on his way to the crater in New Mexico. 
- The Avengers → Item 47 (continues): A Chitauri weapon left behind after the Battle of New York. 
- Captain America: The First Avenger → Agent Carter (One-Shot) (continues): Peggy Carter a year after the war. 
- Agent Carter (One-Shot) → Agent Carter (sets-up): The ABC series grew out of this short. [Wikipedia — Marvel One-Shots](https://en.wikipedia.org/wiki/Marvel_One-Shots)
- Iron Man 3 → All Hail the King (continues): Trevor Slattery in prison after the events of Iron Man 3. 
- All Hail the King → Shang-Chi and the Legend of the Ten Rings (sets-up): Reveals that a real Mandarin exists and is not pleased. 
- Spider-Man: Across the Spider-Verse → Spider-Man: Beyond the Spider-Verse (sequel): The concluding film of the Spider-Verse trilogy. [Wikipedia — Spider-Man: Beyond the Spider-Verse](https://en.wikipedia.org/wiki/Spider-Man%3A_Beyond_the_Spider-Verse)
- X-Men '97 → X-Men '97 — Season 3 (sequel): Next season. [GamesRadar+ — X-Men '97 season 3 complete, season 4 in development](https://www.gamesradar.com/entertainment/marvel-movies/marvel-tv-head-confirms-x-men-97-season-3-is-complete-and-season-4-is-officially-in-development-with-scripts-already-underway/)
- X-Men '97 — Season 3 → X-Men '97 — Season 4 (sequel): Next season. [GamesRadar+ — X-Men '97 season 3 complete, season 4 in development](https://www.gamesradar.com/entertainment/marvel-movies/marvel-tv-head-confirms-x-men-97-season-3-is-complete-and-season-4-is-officially-in-development-with-scripts-already-underway/)
- Your Friendly Neighborhood Spider-Man — Season 2 → Your Friendly Neighborhood Spider-Man — Season 3 (sequel): Next season. [Wikipedia — List of Marvel Cinematic Universe television series](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_television_series)
- Marvel Zombies: The Winter Soldier → Marvel Zombies: The Fist of Khonshu (sequel): The next of three yearly Marvel Zombies specials. [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series))
- Marvel Zombies: The Fist of Khonshu → Marvel Zombies: The Last Guardian (sequel): The last of three yearly Marvel Zombies specials. [Wikipedia — Marvel Zombies (TV series)](https://en.wikipedia.org/wiki/Marvel_Zombies_(TV_series))
- Spider-Man: Into the Spider-Verse → Spider-Noir (thematic): Nicolas Cage voiced Spider-Man Noir in Into the Spider-Verse; Sony has not said the live-action series is connected. [Wikipedia — Spider-Noir](https://en.wikipedia.org/wiki/Spider-Noir)
- X-Men → Legion (thematic): A Fox-produced X-Men series in its own continuity. [Wikipedia — Legion (TV series)](https://en.wikipedia.org/wiki/Legion_(TV_series))
- X-Men → The Gifted (thematic): A Fox-produced X-Men series in its own continuity. [Wikipedia — The Gifted (American TV series)](https://en.wikipedia.org/wiki/The_Gifted_(American_TV_series))
- Blade → Blade (Marvel Studios) (thematic): A Marvel Studios take on the character, announced in 2019 and since abandoned. [GamesRadar+ — Mahershala Ali on Marvel not going ahead with Blade](https://www.gamesradar.com/entertainment/marvel-movies/mahershala-ali-blames-marvel-for-not-going-ahead-with-mcu-blade-reboot-if-they-wanted-to-do-the-movie-we-wouldve-done-the-movie/)
- Guardians of the Galaxy → Nova (untitled film) (references): The Nova Corps were introduced in Guardians of the Galaxy. [Wikipedia — List of Marvel Cinematic Universe films](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- Daredevil: Born Again → Daredevil: Born Again — Season 3 (sequel): The third and final season. [Wikipedia — Daredevil: Born Again season 3](https://en.wikipedia.org/wiki/Daredevil%3A_Born_Again_season_3)

Every relationship now carries a confidence level and a supporting source. Distribution: Officially confirmed 227, Strongly supported 17, Unconfirmed 4, Fan theory 3, Officially connected 1.
Direct sequels were split out from story continuations (33 links), and Civil War → Your Friendly Neighborhood Spider-Man is now an alternate-timeline link. Duplicate relationships: none (enforced by validation).

## 7. Unverified claims requiring manual review

- **Blade (Marvel Studios)** — Status: cancelled: Based on interviews with Kevin Feige and Mahershala Ali (July 2026); no formal studio announcement found.
- **Avengers: Secret Wars** — Filming start: Insider reports conflict on whether principal photography began in late 2026.
- **Avengers: Endgame Encore** — Runtime ~185 min and Disney+ availability: From a cinema listing and secondary coverage; no official runtime or streaming date found.
- **one-shots** — Placement on Disney+'s MCU timeline: Reported by SYFY WIRE; marvel.com and Disney+ pages could not be read by our tools.
- **Daredevil: Born Again — Season 3** — Episode count: Eight episodes reported by press; not announced officially.
- **marvel.com** — Primary-source verification: marvel.com returns HTTP 403 to automated clients, so official pages were cited but not machine-checked.

Titles found in the reference's MCU categories that are not in the database:

- Untitled Doctor Strange in the Multiverse of Madness sequel — Redirects into the Doctor Strange in the Multiverse of Madness article; development status needs manual review before adding.
- Untitled Eternals sequel — Redirects into the Eternals article; whether a sequel is still in development needs manual review.
- Untitled Wakanda series — Redirects into the MCU television list; a Proximity Media Wakanda series was reported in development by November 2022. Current status needs review.
- Inhumans (film) — Unproduced film removed from Marvel's slate in 2016; would be added as cancelled if in scope.
- Runaways (film) — Unproduced film shelved in the early 2010s and later developed as the Hulu series; would be added as cancelled if in scope.
- Ghost Rider (TV series) — Planned Hulu series (Adventure into Fear) dropped during development in 2019; would be added as cancelled if in scope.

No open conflicts: every automatically checked fact matches the reference.
