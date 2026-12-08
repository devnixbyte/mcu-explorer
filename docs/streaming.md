# Where to watch: the streaming database

Every film and series page has a **Where to watch** section, and the Watch Guide shows the same panel. Both read one database, [`data/streaming.json`](../data/streaming.json), through [`src/lib/streaming/`](../src/lib/streaming/). Nothing about streaming is written into individual pages.

## What a record says

| Field                           | Meaning                                                                                                                       |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `project`                       | The project id used everywhere else in the database                                                                           |
| `provider`                      | A service in `providers` (name, badge colour, logo when a licensed source supplied one, the countries it operates in)         |
| `country`                       | `null` for a **listing**; a country code for **regional availability**                                                        |
| `type`                          | Regional records only: `subscription`, `free` (with ads), `rent` or `buy`                                                     |
| `url`, `urlKind`                | `direct`: the service's own page for the title · `aggregator`: the title's watch page on the availability source              |
| `status`, `verification`        | `listed` / `listed` for listings · `available` / `verified` for regional records · `needs-review` when a later check disagreed |
| `source`, `sourceUrl`, `checked` | Where the record came from and when it was last confirmed                                                                     |
| `linkCheck`                     | Last link check: `ok`; `missing` (404 from the country in `from`, hidden for that country only); `broken` (set in review, hidden everywhere); `unverifiable` (redirected or refused) |

`regionChecks` records which countries' catalogues were checked for a project. A checked country with no records means "not available there".

## How pages read it

For the reader's region (India by default; the choice is saved in the browser and shared with the Watch Guide):

1. **Not released yet:** no services are shown.
2. **Verified:** regional records exist. They are grouped into _Included with subscription_, _Free with ads_, _Rent_ and _Buy_, each with the date it was verified.
3. **Not available in the region:** the region was checked and nothing was listed.
4. **Availability not verified:** no regional check yet. Services that have a page for the title and operate in that country are shown as _listed_. The page says plainly that availability there was not checked. Disney+ is never shown for India, and JioHotstar is never shown outside it.
5. Otherwise: "No verified streaming availability found in your region."

Broken links and records marked `needs-review` are never shown as available.

## Keeping it current

`pnpm streaming` (also run daily by [`.github/workflows/refresh.yml`](../.github/workflows/refresh.yml), which opens a pull request for review):

- **Wikidata** (CC0 open data, public API) provides each service's title id for a film or series: JioHotstar, Disney+, Netflix, Prime Video, Apple TV, Google TV, Hulu, HBO Max and Sony LIV. These become direct links. A season with no listing of its own uses its series' listing.
- **TMDB's watch-provider API**, whose data is supplied by JustWatch, runs only when `TMDB_API_KEY` is set. It says how each title is offered in each supported country, and only these records count as verified availability. The project-to-TMDB match comes from Wikidata's TMDB id, not a title search.
- `--check-links --from=<country>` requests each direct link once and reads no catalogue data. A 404 or 410 marks the link `missing` for the checking country only, because services such as Netflix answer 404 for titles they don't offer there; each one is queued for review. A redirect to another site, such as Disney+ from India, marks it `unverifiable`, not missing.

Nothing is deleted silently. A listing or offer that disappears is kept, marked `needs-review`, logged in `data/history.json` (entity `availability`, kind `flagged`) and queued in `data/review.json`. New and changed records are logged too.

JustWatch's website and the streaming services' catalogues are not scraped. Regional availability comes only from the licensed TMDB API.
