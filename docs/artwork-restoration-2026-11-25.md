# Artwork restoration — 2026-11-25

A full audit of all 141 projects. Every image listed was checked by eye against its project: the title on the artwork, and the season where relevant. Each review is recorded in `data/artwork-review.json`, and `pnpm artwork:check` re-validates everything. The live audit, regenerated on every run, is [artwork-audit.md](artwork-audit.md).

**Result:** 121 projects have verified official artwork: 86 posters, 15 season 1 posters and 20 title cards. 20 have none; 16 of those are unreleased. Before this pass, 115 projects had an image, and 34 of those images were wrong.

**Sources.** Images come from each project's own English Wikipedia article. The posters there are official studio promotional artwork, hosted as non-free media under fair use; the file page and licence are recorded for every image. The pipeline also supports TMDB for missing posters and for backdrops (server-side key, exact title and year matches only). No `TMDB_API_KEY` is configured locally or on the deployment, so TMDB was not used. No image was generated, edited or taken from a fan site.

**Quality.** Wikipedia keeps non-free posters at a reduced size, typically 220–270 px wide. The old pipeline enlarged them to 240×360 and re-compressed them. Images are now stored at their source size, never upscaled, as high-quality WebP, plus 96 px thumbnails for the map.

## Added (previously a placeholder) (7)

| ID | Project | Before | After | Note |
|---|---|---|---|---|
| item-47 | Item 47 | placeholder | Official poster: `Item 47 poster.jpg` (254×391) | Found on the project's own article. |
| agent-carter-one-shot | Agent Carter (One-Shot) | placeholder | Official poster: `Agent Carter (film) poster.jpg` (250×384) | Found on the project's own article. |
| all-hail-the-king | All Hail the King | placeholder | Official poster: `All Hail the King poster.jpg` (259×398) | Found on the project's own article. |
| spider-noir | Spider-Noir | placeholder | Official poster: `Spider-Noir poster.jpg` (258×387) | Found on the project's own article. |
| legion | Legion | placeholder | Official season 1 poster: `Legion season 1 poster.jpg` (258×386) | Found on the project's own article. |
| the-gifted | The Gifted | placeholder | Official season 1 poster: `The Gifted season 1.jpg` (258×387) | Found on the project's own article. |
| beyond-the-spider-verse | Spider-Man: Beyond the Spider-Verse | placeholder | Official title card (uncropped): `Spider-Man Beyond the Spider-Verse logo.jpg` (508×196) | Found on the project's own article. |

## Replaced (the old image was incorrect) (13)

| ID | Project | Before | After | Note |
|---|---|---|---|---|
| loki | Loki | `Loki_(TV_series)_logo.png` | Official season 1 poster: `Loki season 1 poster.jpeg` (260×386) | Was a landscape logo cropped into a fake 2:3 poster. |
| what-if | What If...? | `What_If...?_(TV_series)_logo.png` | Official season 1 poster: `What If...? season 1 poster.jpeg` (260×386) | Was a landscape logo cropped into a fake 2:3 poster. |
| daredevil-born-again | Daredevil: Born Again | `Daredevil_Born_Again_logo.jpeg` | Official season 1 poster: `Daredevil Born Again season 1 poster.jpg` (260×385) | Was a landscape logo cropped into a fake 2:3 poster. |
| your-friendly-neighborhood-spider-man | Your Friendly Neighborhood Spider-Man | `Your_Friendly_Neighborhood_Spider-Man_logo.png` | Official season 1 poster: `Your Friendly Neighborhood Spider-Man season 1.jpg` (259×384) | Was a landscape logo cropped into a fake 2:3 poster. |
| x-men-97 | X-Men '97 | `X-Men_'97_logo.png` | Official season 1 poster: `X-Men '97 season 1 poster.jpg` (259×384) | Was a landscape logo cropped into a fake 2:3 poster. |
| daredevil-netflix | Daredevil | `Daredevil_(TV_series)_logo.jpg` | Official season 1 poster: `Daredevil season 1 poster.jpg` (250×385) | Was a landscape logo cropped into a fake 2:3 poster. |
| jessica-jones | Jessica Jones | `Jessica_Jones_(TV_series)_logo.jpg` | Official season 1 poster: `Jessica Jones season 1 poster.jpg` (259×383) | Was a landscape logo cropped into a fake 2:3 poster. |
| luke-cage | Luke Cage | `Luke_Cage_(TV_series)_logo.png` | Official season 1 poster: `Luke Cage season 1 poster.jpeg` (250×355) | Was a landscape logo cropped into a fake 2:3 poster. |
| iron-fist | Iron Fist | `Iron_Fist_(TV_series)_logo.png` | Official season 1 poster: `Iron Fist season 1 poster.jpg` (259×384) | Was a landscape logo cropped into a fake 2:3 poster. |
| punisher-netflix | The Punisher | `Punisher_(TV_series)_logo.jpg` | Official season 1 poster: `The Punisher season 1 poster.jpg` (220×326) | Was a landscape logo cropped into a fake 2:3 poster. |
| agents-of-shield | Agents of S.H.I.E.L.D. | `Agents_of_S.H.I.E.L.D._logo.jpg` | Official season 1 poster: `Agents of S.H.I.E.L.D. season 1 poster.jpeg` (273×364) | Was a landscape logo cropped into a fake 2:3 poster. |
| agent-carter | Agent Carter | `Agent_Carter_(TV_series)_logo.png` | Official season 1 poster: `Agent Carter season 1 poster.jpg` (273×364) | Was a landscape logo cropped into a fake 2:3 poster. |
| cloak-and-dagger | Cloak & Dagger | `Cloak_&_Dagger_(TV_series)_logo.jpg` | Official season 1 poster: `Cloak & Dagger season 1 poster.jpg` (259×385) | Was a landscape logo cropped into a fake 2:3 poster. |

## Fixed (a season was showing its parent series' poster) (1)

| ID | Project | Before | After | Note |
|---|---|---|---|---|
| yfnsm-season-2 | Your Friendly Neighborhood Spider-Man — Season 2 | `Your_Friendly_Neighborhood_Spider-Man_logo.png` | Official poster: `Your Friendly Neighborhood Spider-Man season 2 poster.jpg` (259×345) | Was using its parent series' poster. |

## Fixed (a title card had been cropped into a fake poster) (19)

| ID | Project | Before | After | Note |
|---|---|---|---|---|
| wandavision | WandaVision | `WandaVision_logo.png`, cropped to 2:3 | Official title card (uncropped): `WandaVision logo.png` (415×239) | No poster exists in the sources; the title card is now shown whole. |
| falcon-and-winter-soldier | The Falcon and the Winter Soldier | `The_Falcon_and_the_Winter_Soldier_logo.png`, cropped to 2:3 | Official title card (uncropped): `The Falcon and the Winter Soldier logo.png` (421×236) | No poster exists in the sources; the title card is now shown whole. |
| hawkeye | Hawkeye | `Hawkeye_(miniseries)_logo.png`, cropped to 2:3 | Official title card (uncropped): `Hawkeye (miniseries) logo.png` (422×237) | No poster exists in the sources; the title card is now shown whole. |
| moon-knight | Moon Knight | `Moon_Knight_(miniseries)_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `Moon Knight (miniseries) logo.jpg` (422×237) | No poster exists in the sources; the title card is now shown whole. |
| ms-marvel | Ms. Marvel | `Ms._Marvel_(miniseries)_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `Ms. Marvel (miniseries) logo.jpg` (422×237) | No poster exists in the sources; the title card is now shown whole. |
| she-hulk | She-Hulk: Attorney at Law | `She-Hulk_Attorney_at_Law_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `She-Hulk Attorney at Law logo.jpg` (400×225) | No poster exists in the sources; the title card is now shown whole. |
| secret-invasion | Secret Invasion | `Secret_Invasion_(miniseries)_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `Secret Invasion (miniseries) logo.jpg` (500×196) | No poster exists in the sources; the title card is now shown whole. |
| echo | Echo | `Echo_(miniseries)_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `Echo (miniseries) logo.jpg` (415×227) | No poster exists in the sources; the title card is now shown whole. |
| agatha-all-along | Agatha All Along | `Agatha_All_Along_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `Agatha All Along logo.jpg` (421×237) | No poster exists in the sources; the title card is now shown whole. |
| ironheart | Ironheart | `Ironheart_(miniseries)_logo.png`, cropped to 2:3 | Official title card (uncropped): `Ironheart (miniseries) logo.png` (458×217) | No poster exists in the sources; the title card is now shown whole. |
| visionquest | VisionQuest | `VisionQuest_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `VisionQuest logo.jpg` (387×258) | No poster exists in the sources; the title card is now shown whole. |
| i-am-groot | I Am Groot | `I_Am_Groot_logo.jpeg`, cropped to 2:3 | Official title card (uncropped): `I Am Groot logo.jpeg` (422×237) | No poster exists in the sources; the title card is now shown whole. |
| eyes-of-wakanda | Eyes of Wakanda | `Eyes_of_Wakanda_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `Eyes of Wakanda logo.jpg` (528×189) | No poster exists in the sources; the title card is now shown whole. |
| marvel-zombies | Marvel Zombies | `Marvel_Zombies_(TV_series)_logo.png`, cropped to 2:3 | Official title card (uncropped): `Marvel Zombies (TV series) logo.png` (407×245) | No poster exists in the sources; the title card is now shown whole. |
| the-defenders | The Defenders | `The_Defenders_(miniseries)_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `The Defenders (miniseries) logo.jpg` (300×170) | No poster exists in the sources; the title card is now shown whole. |
| inhumans | Inhumans | `Inhumans_(TV_series)_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `Inhumans (TV series) logo.jpg` (300×169) | No poster exists in the sources; the title card is now shown whole. |
| runaways | Runaways | `Runaways_(TV_series)_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `Runaways (TV series) logo.jpg` (300×169) | No poster exists in the sources; the title card is now shown whole. |
| helstrom | Helstrom | `Helstrom_(TV_series)_logo.jpeg`, cropped to 2:3 | Official title card (uncropped): `Helstrom (TV series) logo.jpeg` (419×239) | No poster exists in the sources; the title card is now shown whole. |
| x-men-animated-series | X-Men: The Animated Series | `X-Men_The_Animated_Series_logo.jpg`, cropped to 2:3 | Official title card (uncropped): `X-Men The Animated Series logo.jpg` (320×240) | No poster exists in the sources; the title card is now shown whole. |

## Removed (the old image was incorrect and no correct one exists) (1)

| ID | Project | Before | After | Note |
|---|---|---|---|---|
| daredevil-born-again-s3 | Daredevil: Born Again — Season 3 | `Daredevil_Born_Again_logo.jpeg` | placeholder | No official poster released yet (the article has no lead image). |

## No verified artwork found (19)

| ID | Project | Reason |
|---|---|---|
| endgame-encore | Avengers: Endgame Encore | No dedicated official artwork found in the available sources (no article for this project). |
| the-consultant | The Consultant | No dedicated official artwork found in the available sources (the article covers Marvel One-Shots, not this project specifically). |
| a-funny-thing-thors-hammer | A Funny Thing Happened on the Way to Thor's Hammer | No dedicated official artwork found in the available sources (the article covers Marvel One-Shots, not this project specifically). |
| wonder-man | Wonder Man | No dedicated official artwork found in the available sources (the article has no lead image). |
| avengers-secret-wars | Avengers: Secret Wars | No official poster released yet (no article for this project). |
| marvel-zombies-winter-soldier | Marvel Zombies: The Winter Soldier | No official poster released yet (the article covers Marvel Zombies (TV series), not this project specifically). |
| x-men-mcu | X-Men | No official poster released yet (the article covers List of Marvel Cinematic Universe films, not this project specifically). |
| ghost-rider-2028 | Ghost Rider | No official poster released yet (the article covers List of Marvel Cinematic Universe films, not this project specifically). |
| black-panther-3 | Black Panther 3 | No official poster released yet (the article covers Black Panther: Wakanda Forever, not this project specifically). |
| armor-wars | Armor Wars | No official poster released yet (the article covers List of Marvel Cinematic Universe films, not this project specifically). |
| shang-chi-2 | Untitled Shang-Chi sequel | No official poster released yet (the article covers Shang-Chi and the Legend of the Ten Rings, not this project specifically). |
| x-men-97-season-3 | X-Men '97 — Season 3 | No official poster released yet (no article for this project). |
| x-men-97-season-4 | X-Men '97 — Season 4 | No official poster released yet (no article for this project). |
| yfnsm-season-3 | Your Friendly Neighborhood Spider-Man — Season 3 | No official poster released yet (no article for this project). |
| marvel-zombies-fist-of-khonshu | Marvel Zombies: The Fist of Khonshu | No official poster released yet (the article covers Marvel Zombies (TV series), not this project specifically). |
| marvel-zombies-last-guardian | Marvel Zombies: The Last Guardian | No official poster released yet (the article covers Marvel Zombies (TV series), not this project specifically). |
| zodiac | Zodiac | No official poster released yet (the article has no lead image). |
| nova | Nova (untitled film) | No official poster released yet (the article covers List of Marvel Cinematic Universe films, not this project specifically). |
| blade-mcu | Blade (Marvel Studios) | No official poster released yet (the article has no lead image). |

## Kept (already correct; re-stored at source resolution) (81)

| ID | Project | Artwork |
|---|---|---|
| iron-man | Iron Man | Official poster: `Iron Man (2008 film) poster.jpg` (260×384) |
| incredible-hulk | The Incredible Hulk | Official poster: `The Incredible Hulk (film) poster.jpg` (260×384) |
| iron-man-2 | Iron Man 2 | Official poster: `Iron Man 2 poster.jpg` (260×384) |
| thor | Thor | Official poster: `Thor (film) poster.jpg` (260×384) |
| captain-america-first-avenger | Captain America: The First Avenger | Official poster: `Captain America The First Avenger poster.jpg` (260×384) |
| the-avengers | The Avengers | Official poster: `The Avengers (2012 film) poster.jpg` (260×384) |
| iron-man-3 | Iron Man 3 | Official poster: `Iron Man 3 poster.jpg` (260×385) |
| thor-dark-world | Thor: The Dark World | Official poster: `Thor The Dark World poster.jpg` (260×384) |
| winter-soldier | Captain America: The Winter Soldier | Official poster: `Captain America The Winter Soldier poster.jpg` (260×384) |
| guardians-of-the-galaxy | Guardians of the Galaxy | Official poster: `Guardians of the Galaxy (film) poster.jpg` (260×384) |
| age-of-ultron | Avengers: Age of Ultron | Official poster: `Avengers Age of Ultron poster.jpg` (260×384) |
| ant-man | Ant-Man | Official poster: `Ant-Man (film) poster.jpg` (260×384) |
| civil-war | Captain America: Civil War | Official poster: `Captain America Civil War poster.jpg` (260×384) |
| doctor-strange | Doctor Strange | Official poster: `Doctor Strange (2016 film) poster.jpg` (260×384) |
| guardians-vol-2 | Guardians of the Galaxy Vol. 2 | Official poster: `Guardians of the Galaxy Vol. 2 poster.jpg` (259×384) |
| homecoming | Spider-Man: Homecoming | Official poster: `Spider-Man Homecoming poster.jpg` (260×384) |
| thor-ragnarok | Thor: Ragnarok | Official poster: `Thor Ragnarok poster.jpg` (220×326) |
| black-panther | Black Panther | Official poster: `Black Panther (film) poster.jpg` (220×326) |
| infinity-war | Avengers: Infinity War | Official poster: `Avengers Infinity War poster.jpg` (220×326) |
| ant-man-and-the-wasp | Ant-Man and the Wasp | Official poster: `Ant-Man and the Wasp poster.jpg` (220×326) |
| captain-marvel | Captain Marvel | Official poster: `Captain Marvel (film) poster.jpg` (220×326) |
| endgame | Avengers: Endgame | Official poster: `Avengers Endgame poster.jpg` (220×326) |
| far-from-home | Spider-Man: Far From Home | Official poster: `Spider-Man Far From Home poster.jpg` (220×326) |
| black-widow | Black Widow | Official poster: `Black Widow (2021 film) poster.jpg` (259×384) |
| shang-chi | Shang-Chi and the Legend of the Ten Rings | Official poster: `Shang-Chi and the Legend of the Ten Rings poster.jpeg` (259×384) |
| eternals | Eternals | Official poster: `Eternals (film) poster.jpeg` (250×370) |
| no-way-home | Spider-Man: No Way Home | Official poster: `Spider-Man No Way Home poster.jpg` (258×387) |
| multiverse-of-madness | Doctor Strange in the Multiverse of Madness | Official poster: `Doctor Strange in the Multiverse of Madness poster.jpg` (259×384) |
| love-and-thunder | Thor: Love and Thunder | Official poster: `Thor Love and Thunder poster.jpeg` (260×385) |
| wakanda-forever | Black Panther: Wakanda Forever | Official poster: `Black Panther Wakanda Forever poster.jpg` (260×385) |
| quantumania | Ant-Man and the Wasp: Quantumania | Official poster: `Ant-Man and the Wasp Quantumania poster.jpg` (260×387) |
| guardians-vol-3 | Guardians of the Galaxy Vol. 3 | Official poster: `Guardians of the Galaxy Vol. 3 poster.jpg` (259×384) |
| the-marvels | The Marvels | Official poster: `The Marvels poster.jpg` (238×353) |
| deadpool-and-wolverine | Deadpool & Wolverine | Official poster: `Deadpool & Wolverine poster.jpg` (259×384) |
| brave-new-world | Captain America: Brave New World | Official poster: `Captain America Brave New World poster.jpg` (259×384) |
| thunderbolts | Thunderbolts* | Official poster: `Thunderbolts* poster.jpg` (259×383) |
| fantastic-four-first-steps | The Fantastic Four: First Steps | Official poster: `The Fantastic Four First Steps poster.jpg` (259×383) |
| brand-new-day | Spider-Man: Brand New Day | Official poster: `Spider-Man Brand New Day poster.jpg` (258×387) |
| werewolf-by-night | Werewolf by Night | Official poster: `Werewolf by Night (TV special) poster.jpg` (260×384) |
| guardians-holiday-special | The Guardians of the Galaxy Holiday Special | Official poster: `The Guardians of the Galaxy Holiday Special poster.jpg` (259×384) |
| punisher-one-last-kill | The Punisher: One Last Kill | Official poster: `The Punisher One Last Kill poster.jpg` (260×385) |
| x-men | X-Men | Official poster: `X-MenfilmPoster.jpg` (248×368) |
| x2 | X2: X-Men United | Official poster: `X2 poster.jpg` (260×384) |
| x-men-last-stand | X-Men: The Last Stand | Official poster: `X-Men The Last Stand 2006 theatrical poster.jpg` (262×380) |
| x-men-origins-wolverine | X-Men Origins: Wolverine | Official poster: `X-Men Origins Wolverine theatrical poster.jpg` (250×371) |
| x-men-first-class | X-Men: First Class | Official poster: `X-MenFirstClassMoviePoster.jpg` (259×384) |
| the-wolverine | The Wolverine | Official poster: `The Wolverine posterUS.jpg` (263×378) |
| days-of-future-past | X-Men: Days of Future Past | Official poster: `X-Men Days of Future Past poster.jpg` (259×383) |
| x-men-apocalypse | X-Men: Apocalypse | Official poster: `X-Men - Apocalypse.jpg` (259×384) |
| dark-phoenix | Dark Phoenix | Official poster: `Dark Phoenix (film).png` (250×370) |
| deadpool | Deadpool | Official poster: `Deadpool (2016 poster).png` (257×385) |
| deadpool-2 | Deadpool 2 | Official poster: `Deadpool 2 poster.jpg` (220×326) |
| logan | Logan | Official poster: `Logan 2017 poster.jpg` (220×326) |
| new-mutants | The New Mutants | Official poster: `TheNewMutantsPoster.jpeg` (257×386) |
| spider-man-2002 | Spider-Man | Official poster: `Spider-Man (2002 film) poster.jpg` (260×383) |
| spider-man-2 | Spider-Man 2 | Official poster: `Spider-Man 2 USA poster.jpg` (259×383) |
| spider-man-3 | Spider-Man 3 | Official poster: `Spider-Man 3, International Poster.jpg` (260×382) |
| amazing-spider-man | The Amazing Spider-Man | Official poster: `The Amazing Spider-Man (film) poster.jpg` (259×384) |
| amazing-spider-man-2 | The Amazing Spider-Man 2 | Official poster: `The Amazing Spider-Man 2 poster.jpg` (259×383) |
| venom | Venom | Official poster: `Venom (2018 film) poster.png` (266×378) |
| venom-let-there-be-carnage | Venom: Let There Be Carnage | Official poster: `Venom Let There Be Carnage poster.jpg` (259×384) |
| venom-the-last-dance | Venom: The Last Dance | Official poster: `Venom The Last Dance Poster.jpg` (250×375) |
| morbius | Morbius | Official poster: `Morbius (film) poster.jpg` (258×382) |
| madame-web | Madame Web | Official poster: `Madame Web (film) poster.jpg` (259×384) |
| kraven-the-hunter | Kraven the Hunter | Official poster: `Kraven the Hunter (film) poster.jpg` (258×387) |
| into-the-spider-verse | Spider-Man: Into the Spider-Verse | Official poster: `Spider-Man Into the Spider-Verse poster.png` (260×385) |
| across-the-spider-verse | Spider-Man: Across the Spider-Verse | Official poster: `Spider-Man- Across the Spider-Verse poster.jpg` (259×385) |
| blade | Blade | Official poster: `Blade movie.jpg` (258×387) |
| blade-ii | Blade II | Official poster: `Blade II movie.jpg` (250×317) |
| blade-trinity | Blade: Trinity | Official poster: `Blade Trinity poster.JPG` (259×384) |
| daredevil-2003 | Daredevil | Official poster: `Daredevil poster.JPG` (250×375) |
| elektra | Elektra | Official poster: `Elektra teaser.jpg` (259×383) |
| hulk-2003 | Hulk | Official poster: `Hulk movie.jpg` (256×376) |
| ghost-rider | Ghost Rider | Official poster: `GhostRiderBigPoster.jpg` (259×383) |
| ghost-rider-spirit-of-vengeance | Ghost Rider: Spirit of Vengeance | Official poster: `Ghost Rider 2 Poster.jpg` (259×384) |
| punisher-2004 | The Punisher | Official poster: `Punisher ver2.jpg` (260×383) |
| punisher-war-zone | Punisher: War Zone | Official poster: `Punisherwarzoneteaser.jpg` (259×384) |
| fantastic-four-2005 | Fantastic Four | Official poster: `Fantastic Four poster.jpg` (260×384) |
| rise-of-the-silver-surfer | Fantastic Four: Rise of the Silver Surfer | Official poster: `Fantastic Four 2 Poster.jpg` (264×378) |
| fantastic-four-2015 | Fantastic Four | Official poster: `Fantastic Four 2015 poster.jpg` (260×384) |
| avengers-doomsday | Avengers: Doomsday | Official poster: `Avengers Doomsday poster.jpg` (250×371) |

