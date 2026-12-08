import { z } from "zod";

/**
 * The streaming-availability database (data/streaming.json), shared by every page that shows where
 * to watch something. Nothing is hard-coded per page: project pages, the Watch Guide and the API all
 * read these records, so a project shows the same answer everywhere.
 *
 * Two kinds of record:
 *  - Listings (country: null) come from Wikidata, which records each service's own title id for a
 *    film or series. They give a direct, title-specific link, but say nothing about which countries
 *    the title is currently offered in. They are shown as "listed", never as "available".
 *  - Regional records (country: "IN", "US"…) come from a licensed regional catalogue (TMDB's
 *    watch-provider data, supplied by JustWatch) and say how a title is offered in that country:
 *    subscription, free with ads, rent or buy. Only these count as verified availability.
 */

export const AVAILABILITY_TYPES = ["subscription", "free", "rent", "buy"] as const;
export type AvailabilityType = (typeof AVAILABILITY_TYPES)[number];

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const country = z.string().regex(/^[A-Z]{2}$/);

export const providerSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  /** Two or three letters for the badge; no brand logo files are bundled. */
  short: z.string().max(3),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  /** Logo image, when one was supplied by a licensed source (TMDB). */
  logo: z.string().nullable().default(null),
  /** How the service usually offers titles: by subscription, as a store (rent or buy), or both. */
  model: z.enum(["subscription", "store", "mixed", "free"]),
  /** Countries the service operates in, among the supported regions. Empty means all of them. */
  regions: z.array(country),
  homepage: z.string().url(),
});

export const linkCheckSchema = z.object({
  /**
   * ok: opens the title page · missing: not found (404/410) from the checking country, which for
   * services with regional catalogues usually means "not offered there" · broken: gone everywhere
   * (set by review) · unverifiable: the check was redirected elsewhere or refused.
   */
  status: z.enum(["ok", "missing", "broken", "unverifiable"]),
  /** Country the check ran from. A "missing" result only applies there. */
  from: country.optional(),
  checked: iso,
  note: z.string().optional(),
});

export const streamingRecordSchema = z.object({
  id: z.string(),
  project: z.string(),
  provider: z.string(),
  /** null for a listing (any region the service operates in, availability not verified). */
  country: country.nullable(),
  /** Regional records only. */
  type: z.enum(AVAILABILITY_TYPES).nullable(),
  url: z.string().url(),
  /** direct: the service's own title page · aggregator: a title-specific page on the availability source. */
  urlKind: z.enum(["direct", "aggregator"]),
  status: z.enum(["listed", "available"]),
  /** listed: a title page exists · verified: confirmed for the country · needs-review: a later check disagreed. */
  verification: z.enum(["listed", "verified", "needs-review"]),
  source: z.enum(["wikidata", "tmdb", "manual"]),
  sourceUrl: z.string().url(),
  checked: iso,
  linkCheck: linkCheckSchema.optional(),
  note: z.string().optional(),
});

export const regionCheckSchema = z.object({ project: z.string(), country, source: z.enum(["tmdb", "manual"]), checked: iso });

export const streamingFileSchema = z.object({
  lastChecked: iso.nullable(),
  regions: z.array(z.tuple([country, z.string()])).min(1),
  defaultRegion: country,
  providers: z.array(providerSchema),
  /** Which Wikidata item each project was matched to, so later runs need no title search. */
  titles: z.record(z.string(), z.object({ wikidata: z.string().regex(/^Q\d+$/), via: z.string().optional(), tmdb: z.string().optional() })),
  records: z.array(streamingRecordSchema),
  /** Countries whose catalogue was checked for a project; a check with no records means "not available there". */
  regionChecks: z.array(regionCheckSchema),
});

export type Provider = z.infer<typeof providerSchema>;
export type StreamingRecord = z.infer<typeof streamingRecordSchema>;
export type RegionCheck = z.infer<typeof regionCheckSchema>;
export type StreamingFile = z.infer<typeof streamingFileSchema>;

/** The part of the database one project page needs. */
export interface ProjectStreaming {
  records: StreamingRecord[];
  regionChecks: RegionCheck[];
}

export const TYPE_LABEL: Record<AvailabilityType, string> = {
  subscription: "Included with subscription",
  free: "Free with ads",
  rent: "Rent",
  buy: "Buy",
};

export type RegionAnswer =
  | { state: "unreleased" }
  /** A regional catalogue lists the title here. */
  | { state: "verified"; checked: string; groups: { type: AvailabilityType; records: StreamingRecord[] }[] }
  /** A regional catalogue was checked and lists nothing here. */
  | { state: "not-available"; checked: string }
  /**
   * No regional catalogue check: only service listings (title pages), if any. Once a regional check
   * exists it is the authority, so listings are not shown beside it.
   */
  | { state: "unknown"; listed: StreamingRecord[] };

const providerServes = (p: Provider | undefined, region: string) => !!p && (p.regions.length === 0 || p.regions.includes(region));

/** What one project's records say about one country. Pure, so the server and the browser agree. */
export function answerFor(data: ProjectStreaming, providers: Provider[], region: string, released: boolean): RegionAnswer {
  if (!released) return { state: "unreleased" };
  const byId = new Map(providers.map((p) => [p.id, p]));
  const lc = (r: StreamingRecord) => r.linkCheck;
  const usable = (r: StreamingRecord) =>
    lc(r)?.status !== "broken" && !(lc(r)?.status === "missing" && (!lc(r)!.from || lc(r)!.from === region));
  const regional = data.records.filter((r) => r.country === region && r.status === "available" && r.verification === "verified" && usable(r));
  const check = data.regionChecks.filter((c) => c.country === region).sort((a, b) => b.checked.localeCompare(a.checked))[0];
  if (regional.length) {
    const groups = AVAILABILITY_TYPES.map((type) => ({ type, records: regional.filter((r) => r.type === type) })).filter((g) => g.records.length);
    const checked = check?.checked ?? regional.map((r) => r.checked).sort().at(-1)!;
    return { state: "verified", checked, groups };
  }
  if (check) return { state: "not-available", checked: check.checked };
  const listed = data.records
    .filter((r) => r.country === null && usable(r) && providerServes(byId.get(r.provider), region))
    .sort((a, b) => (byId.get(a.provider)?.name ?? "").localeCompare(byId.get(b.provider)?.name ?? ""));
  return { state: "unknown", listed };
}
