import { z } from "zod";

/**
 * Zod schemas for the curated JSON data layer. Every file in /data is validated against these,
 * and cross-references are checked, so a broken edit fails tests and the build.
 *
 * Entities: projects · seasons (with episodes) · characters · universes · relationships ·
 * canon classifications · sources · release schedules (upcoming) · update history ·
 * review queue · verification results · sync state.
 */

export const PROJECT_TYPES = ["movie", "series", "animated", "special", "short"] as const;

/** Lifecycle status. Released/completed/ongoing mean the work (or part of it) is out. */
export const PROJECT_STATUSES = [
  "released",
  "completed",
  "ongoing",
  "upcoming",
  "in-production",
  "post-production",
  "in-development",
  "delayed",
  "cancelled",
  "unconfirmed",
] as const;
export const OUT_STATUSES = ["released", "completed", "ongoing"] as const;

/** Which continuity a project belongs to. Separate from the universe it is set in. */
export const CONTINUITIES = [
  "mcu-sacred-timeline",
  "mcu-alternate-timeline",
  "mcu-multiverse",
  "fox-x-men",
  "raimi",
  "webb",
  "sony-spider-man-universe",
  "spider-verse",
  "marvel-tv-legacy",
  "fantastic-four",
  "other-marvel",
  "canon-unclear",
] as const;

/** How firmly a classification or relationship is established. */
export const CONFIDENCES = [
  "officially-confirmed",
  "officially-connected",
  "strongly-supported",
  "unconfirmed",
  "fan-theory",
] as const;

export const CONNECTION_TYPES = [
  "continues",
  "sequel",
  "sets-up",
  "character",
  "multiverse",
  "alternate-timeline",
  "references",
  "thematic",
] as const;
export const TIERS = ["essential", "recommended", "optional"] as const;
export const SOURCE_KINDS = ["official", "on-screen", "press", "reference", "interpretation"] as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isoDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/);
const pair = z.tuple([z.string(), z.string()]);
const id = z.string().regex(/^[a-z0-9-]+$/);

export const projectSchema = z.object({
  id,
  title: z.string().min(1),
  type: z.enum(PROJECT_TYPES),
  status: z.enum(PROJECT_STATUSES),
  /** Short qualifier shown next to the status, e.g. "Filming expected to begin in early 2027". */
  statusNote: z.string().optional(),
  release: isoDate.nullable(),
  phase: z.number().int().min(1).max(7).nullable(),
  universe: z.string(),
  setting: z.string(),
  chrono: z.number().nullable(),
  runtime: z.string(),
  studio: z.string(),
  directors: z.array(z.string()),
  writers: z.array(z.string()).default([]),
  showrunners: z.array(z.string()).default([]),
  cast: z.array(pair),
  introduces: z.array(z.string()).default([]),
  postCredits: z.array(z.string()).default([]),
  plot: z.array(z.string()).default([]),
  tier: z.enum(TIERS),
  storylines: z.array(z.string()),
  imdb: z.number().min(0).max(10).optional(),
  rt: z.number().int().min(0).max(100).optional(),
  synopsis: z.string(),
  /** English Wikipedia article used as the automated reference for this project, if any. */
  wikipedia: z.string().nullable().default(null),
  /** Ids of sources supporting the project's facts. */
  sources: z.array(z.string()).default([]),
  /** Earlier announced release dates, newest last. */
  dateHistory: z
    .array(z.object({ date: isoDate.nullable(), until: isoDate.optional(), source: z.string() }))
    .default([]),
  /** When the project was first officially announced, if known. */
  announced: isoDate.optional(),
  /** When the project entered this database. */
  added: isoDate.optional(),
});

export const episodeSchema = z.object({
  number: z.number().int().min(1),
  overall: z.number().int().nullable().default(null),
  title: z.string(),
  date: isoDate.nullable(),
  directedBy: z.string().default(""),
  writtenBy: z.string().default(""),
  /** Character ids confirmed to appear in this episode (only where catalogued). */
  characters: z.array(z.string()).default([]),
  /** Project ids this episode connects to directly. */
  connections: z.array(z.string()).default([]),
});

export const seasonSchema = z.object({
  project: z.string(),
  season: z.number().int().min(1),
  label: z.string().optional(),
  /** Wikipedia page holding the episode list, and optionally a section heading prefix. */
  wikipedia: z.string().nullable(),
  section: z.string().optional(),
  /** Episode count from an official announcement; null when not announced. */
  announcedEpisodes: z.number().int().nullable(),
  announcedSource: z.string().optional(),
  /** Usual release time, so dates can be shown in the reader's own time zone. */
  releaseTime: z.object({ time: z.string().regex(/^\d{2}:\d{2}$/), zone: z.string(), source: z.string() }).optional(),
  nextSeason: z
    .object({
      status: z.enum(["announced", "in-development", "cancelled", "concluded", "not-announced"]),
      note: z.string(),
      source: z.string().optional(),
      project: z.string().optional(),
    })
    .optional(),
  /** When the episode list was last refreshed from its reference. */
  checked: isoDate.optional(),
  episodes: z.array(episodeSchema),
});

/**
 * How an Earth number is established. Kept separate on purpose: a number in a comics handbook is
 * not assumed to be the one Marvel Studios uses on screen, and vice versa.
 * - on-screen: shown or spoken in an official Marvel or Sony film or series.
 * - published: in an official Marvel/Disney/Sony publication or announcement (handbooks, official
 *   sites, studio statements).
 * - comics: the universe's established number in Marvel Comics continuity.
 * - unconfirmed: suggested by secondary sources or fan databases, not traced to an official one.
 */
export const DESIGNATION_TYPES = ["on-screen", "published", "comics", "unconfirmed"] as const;
/**
 * inspected: the official source itself was read during verification.
 * corroborated: consistently reported by reliable secondary sources (the official source itself,
 *   e.g. a film or a print handbook, could not be inspected directly).
 * reported: described by secondary sources as an official (published) designation, but the
 *   publication itself has not been identified or inspected.
 * unverified: no reliable confirmation found.
 */
export const DESIGNATION_VERIFICATION = ["inspected", "corroborated", "reported", "unverified"] as const;
/** What kind of screen continuity a universe record covers. "grouping" holds several separate ones. */
export const UNIVERSE_CONTINUITY_TYPES = ["film", "television", "film-and-television", "animated", "outside-time", "grouping"] as const;

export const designationSchema = z.object({
  number: z.string().regex(/^Earth-[0-9A-Z]+$/),
  type: z.enum(DESIGNATION_TYPES),
  /** Where the designation appears, in enough detail to find it. */
  appearsIn: z.string(),
  /** The project it appears in, when it appears in one of ours. */
  project: z.string().optional(),
  /** Publication or release date of that appearance, when known. */
  date: isoDate.nullable(),
  /** Primary citation (a source id). */
  source: z.string(),
  /** Further supporting sources. */
  evidence: z.array(z.string()).default([]),
  verification: z.enum(DESIGNATION_VERIFICATION),
  note: z.string().optional(),
});

/**
 * What a universe record stands for.
 * - universe: an ordinary universe or continuity.
 * - franchise: an organisational grouping of related continuities; never holds projects and is not
 *   an Earth.
 * - shared-history: the history several timelines share before they diverge.
 * - segment: a separately shown period of another universe (e.g. a future of that universe).
 * - alternate: an alternate or altered timeline related to another universe.
 */
export const UNIVERSE_ROLES = ["universe", "franchise", "shared-history", "segment", "alternate"] as const;
/**
 * How a universe relates to another one.
 * - diverges-from: shares the other's history up to a divergence (at a project, in a year).
 * - part-of: is a period of the other universe.
 * - altered-from: is an altered or alternate version of the other's timeline.
 * - crossover: its characters cross into the other universe in a project (at), while both remain
 *   separate universes.
 * - related: related continuity, without an established structural relationship.
 */
export const LINEAGE_RELATIONS = ["diverges-from", "part-of", "altered-from", "crossover", "related"] as const;
export const lineageSchema = z.object({
  relation: z.enum(LINEAGE_RELATIONS),
  universe: z.string(),
  /** The project where the relationship happens or is established. */
  at: z.string().optional(),
  /** In-universe year of a divergence. */
  year: z.number().optional(),
  note: z.string(),
  confidence: z.enum(CONFIDENCES),
  source: z.string(),
  evidence: z.array(z.string()).default([]),
});

export const universeSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Short descriptive line (not an Earth number; see `earth`). */
  tagline: z.string(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  kind: z.enum(["main", "branch", "legacy", "unassigned"]),
  description: z.string(),
  role: z.enum(UNIVERSE_ROLES).default("universe"),
  /** Franchise grouping this universe belongs to (a universe with role "franchise"). */
  group: z.string().nullable().default(null),
  /** Documented relationships to other universes. */
  lineage: z.array(lineageSchema).default([]),
  earth: z.object({
    /** The designation that identifies this universe, or null when none is officially established. */
    primary: designationSchema.nullable(),
    /** Other designations (historical, other media, unconfirmed), never merged into the primary. */
    alternates: z.array(designationSchema),
    continuityType: z.enum(UNIVERSE_CONTINUITY_TYPES),
    /** Earliest project in this universe. */
    firstAppearance: z.string().nullable(),
    lastVerified: isoDate,
    /** Why there is no number, or anything a reader must know about the numbers. */
    note: z.string().optional(),
  }),
});

export const storylineSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  /** For named arcs (e.g. a trilogy): the projects in story order. */
  ordered: z.array(z.string()).optional(),
});

export const sourceSchema = z.object({
  id: z.string(),
  label: z.string(),
  url: z.string(),
  kind: z.enum(SOURCE_KINDS),
  publisher: z.string().optional(),
  published: isoDate.optional(),
  checked: isoDate.optional(),
});

export const canonFileSchema = z.object({
  lastVerified: isoDate,
  classifications: z.array(
    z.object({
      continuity: z.enum(CONTINUITIES),
      confidence: z.enum(CONFIDENCES),
      basis: z.enum(["official", "on-screen", "interpretation"]),
      source: z.string(),
      explanation: z.string(),
      projects: z.array(z.string()).min(1),
    }),
  ),
});

export const connectionSchema = z.object({
  from: z.string(),
  to: z.string(),
  type: z.enum(CONNECTION_TYPES),
  note: z.string(),
  confidence: z.enum(CONFIDENCES),
  /** Supporting source id; "on-screen" when the projects themselves show it. */
  source: z.string(),
});
export const connectionsFileSchema = z.object({ connections: z.array(connectionSchema) });

export const characterSchema = z.object({
  id,
  name: z.string(),
  alias: z.string(),
  actors: z.array(z.string()).min(1),
  universe: z.string(),
  /**
   * Shared by the versions of one character in different universes (e.g. every Peter Parker).
   * Groups variants for browsing; each version keeps its own record and appearances.
   */
  identity: z.string().optional(),
  appearances: z.array(z.string()).min(1),
  relationships: z.array(pair),
  arcs: z.array(z.string()),
  status: z.string(),
  upcoming: z.array(z.tuple([z.string(), z.enum(["confirmed", "reported"])])),
  bio: z.string(),
});

export const upcomingFileSchema = z.object({
  lastVerified: isoDate,
  entries: z.array(
    z.object({
      project: z.string(),
      dateStatus: z.enum(["confirmed", "window", "undated"]),
      window: z.string().optional(),
      windowDate: isoDate.optional(),
      production: z.string(),
      promo: z.array(z.object({ label: z.string(), url: z.string().url() })),
      confirmedCast: z.array(pair),
      reported: z.array(z.string()),
      rumors: z.array(z.string()),
      sources: z.array(z.string()).min(1),
      checked: isoDate.optional(),
    }),
  ),
  alsoListed: z.array(z.object({ title: z.string(), note: z.string(), source: z.string() })),
});

export const historyEntrySchema = z.object({
  id: z.string(),
  at: isoDateTime,
  origin: z.enum(["research-audit", "sync", "manual"]),
  kind: z.enum(["added", "changed", "status", "removed", "released", "completed", "flagged"]),
  entity: z.enum(["project", "season", "episode", "connection", "canon", "upcoming", "character", "universe", "availability"]),
  ref: z.string(),
  field: z.string().optional(),
  previous: z.unknown().optional(),
  next: z.unknown().optional(),
  source: z.string().optional(),
  note: z.string().optional(),
});

export const reviewFileSchema = z.object({
  conflicts: z.array(
    z.object({
      id: z.string(),
      detected: isoDate,
      entity: z.string(),
      ref: z.string(),
      field: z.string(),
      current: z.unknown(),
      proposed: z.unknown(),
      currentSource: z.string().optional(),
      proposedSource: z.string(),
      note: z.string(),
    }),
  ),
  candidates: z.array(
    z.object({ title: z.string(), page: z.string(), detected: isoDate, from: z.string(), note: z.string() }),
  ),
  unverified: z.array(z.object({ ref: z.string(), claim: z.string(), reason: z.string() })),
  /** Reference titles a reviewer decided not to add, so detection stops re-raising them. */
  dismissed: z.array(z.object({ page: z.string(), reason: z.string() })).default([]),
});

export const verificationFileSchema = z.object({
  checked: isoDate.nullable(),
  projects: z.record(
    z.string(),
    z.object({
      url: z.string(),
      revision: z.string().nullable(),
      checks: z.record(
        z.string(),
        z.object({
          status: z.enum(["match", "mismatch", "missing"]),
          ours: z.unknown(),
          reference: z.unknown(),
        }),
      ),
    }),
  ),
});

export const syncStateSchema = z.object({
  lastRun: isoDateTime.nullable(),
  ok: z.boolean(),
  error: z.string().optional(),
  durationMs: z.number().optional(),
  summary: z.record(z.string(), z.number()).default({}),
});

export type Project = z.infer<typeof projectSchema>;
export type Season = z.infer<typeof seasonSchema>;
export type Episode = z.infer<typeof episodeSchema>;
export type UniverseDef = z.infer<typeof universeSchema>;
export type Storyline = z.infer<typeof storylineSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Character = z.infer<typeof characterSchema>;
export type Connection = z.infer<typeof connectionSchema>;
export type HistoryEntry = z.infer<typeof historyEntrySchema>;
export type ReviewFile = z.infer<typeof reviewFileSchema>;
export type VerificationFile = z.infer<typeof verificationFileSchema>;
export type SyncState = z.infer<typeof syncStateSchema>;
export type ProjectType = (typeof PROJECT_TYPES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type Continuity = (typeof CONTINUITIES)[number];
export type Confidence = (typeof CONFIDENCES)[number];
export type ConnectionType = (typeof CONNECTION_TYPES)[number];
export type Tier = (typeof TIERS)[number];
export type UpcomingEntry = z.infer<typeof upcomingFileSchema>["entries"][number];
export type AlsoListed = z.infer<typeof upcomingFileSchema>["alsoListed"][number];

export interface Canon {
  continuity: Continuity;
  confidence: Confidence;
  basis: "official" | "on-screen" | "interpretation";
  source: string;
  explanation: string;
}

/** The whole validated dataset. Plain JSON, so it can cross the server/client boundary. */
export interface Dataset {
  projects: Project[];
  seasons: Season[];
  characters: Character[];
  connections: Connection[];
  canon: Record<string, Canon>;
  universes: UniverseDef[];
  storylines: Storyline[];
  sources: Source[];
  upcoming: UpcomingEntry[];
  alsoListed: AlsoListed[];
  history: HistoryEntry[];
  review: ReviewFile;
  verification: VerificationFile;
  syncState: SyncState;
  lastVerified: { canon: string; upcoming: string };
}

export interface RawData {
  projects: unknown[];
  seasons: unknown;
  characters: unknown;
  connections: unknown;
  canon: unknown;
  universes: unknown;
  storylines: unknown;
  sources: unknown;
  upcoming: unknown;
  history: unknown;
  review: unknown;
  verification: unknown;
  syncState: unknown;
}

export type Designation = z.infer<typeof designationSchema>;
export type DesignationType = (typeof DESIGNATION_TYPES)[number];
export type DesignationVerification = (typeof DESIGNATION_VERIFICATION)[number];
export type UniverseContinuityType = (typeof UNIVERSE_CONTINUITY_TYPES)[number];
export type UniverseRole = (typeof UNIVERSE_ROLES)[number];
export type LineageRelation = (typeof LINEAGE_RELATIONS)[number];
export type Lineage = z.infer<typeof lineageSchema>;

export const isOut = (p: { status: ProjectStatus }) => (OUT_STATUSES as readonly string[]).includes(p.status);
export const isOfficial = (c: { confidence: Confidence }) =>
  c.confidence === "officially-confirmed" || c.confidence === "officially-connected";

/** Validates raw JSON and checks that every cross-reference points at something that exists. */
export function buildDataset(raw: RawData): Dataset {
  const projects = z.array(projectSchema).parse(raw.projects);
  const seasons = z.array(seasonSchema).parse(raw.seasons);
  const characters = z.array(characterSchema).parse(raw.characters);
  const universes = z.array(universeSchema).parse(raw.universes);
  const storylines = z.array(storylineSchema).parse(raw.storylines);
  const sources = z.array(sourceSchema).parse(raw.sources);
  const canonFile = canonFileSchema.parse(raw.canon);
  const upcomingFile = upcomingFileSchema.parse(raw.upcoming);
  const connections = connectionsFileSchema.parse(raw.connections).connections;
  const history = z.array(historyEntrySchema).parse(raw.history);
  const review = reviewFileSchema.parse(raw.review);
  const verification = verificationFileSchema.parse(raw.verification);
  const syncState = syncStateSchema.parse(raw.syncState);

  const errors: string[] = [];
  const ids = new Set<string>();
  for (const p of projects) {
    if (ids.has(p.id)) errors.push(`duplicate project id ${p.id}`);
    ids.add(p.id);
  }
  const uni = new Set(universes.map((u) => u.id));
  const story = new Set(storylines.map((s) => s.id));
  const src = new Set(sources.map((s) => s.id));
  const chars = new Set(characters.map((c) => c.id));
  const need = (set: Set<string>, ref: string, where: string) => {
    if (!set.has(ref)) errors.push(`${where}: unknown reference "${ref}"`);
  };

  const canon: Record<string, Canon> = {};
  for (const c of canonFile.classifications) {
    need(src, c.source, `canon(${c.continuity})`);
    for (const pid of c.projects) {
      need(ids, pid, "canon");
      if (canon[pid]) errors.push(`canon: ${pid} classified twice`);
      canon[pid] = {
        continuity: c.continuity,
        confidence: c.confidence,
        basis: c.basis,
        source: c.source,
        explanation: c.explanation,
      };
    }
  }
  // Earth designations: traceable, never shared between universes, never primary if unconfirmed.
  const numberOwner = new Map<string, string>();
  for (const u of universes) {
    const all = [u.earth.primary, ...u.earth.alternates].filter((d): d is Designation => !!d);
    for (const d of all) {
      need(src, d.source, `universe ${u.id} ${d.number}`);
      d.evidence.forEach((e) => need(src, e, `universe ${u.id} ${d.number} evidence`));
      if (d.project) need(ids, d.project, `universe ${u.id} ${d.number}`);
      const owner = numberOwner.get(d.number);
      if (owner && owner !== u.id) errors.push(`${d.number} is assigned to both ${owner} and ${u.id}`);
      numberOwner.set(d.number, u.id);
    }
    if (u.earth.primary?.type === "unconfirmed") errors.push(`universe ${u.id}: an unconfirmed designation cannot be primary`);
    if (u.earth.primary?.verification === "unverified") errors.push(`universe ${u.id}: an unverified designation cannot be primary`);
    if (u.earth.firstAppearance) need(ids, u.earth.firstAppearance, `universe ${u.id}.firstAppearance`);
    // Franchise groupings and lineage must point at real records.
    if (u.group) {
      const g = universes.find((x) => x.id === u.group);
      if (!g) errors.push(`universe ${u.id}.group: unknown universe "${u.group}"`);
      else if (g.role !== "franchise") errors.push(`universe ${u.id}.group: "${u.group}" is not a franchise grouping`);
    }
    for (const l of u.lineage) {
      need(uni, l.universe, `universe ${u.id}.lineage`);
      if (l.at) need(ids, l.at, `universe ${u.id}.lineage.at`);
      need(src, l.source, `universe ${u.id}.lineage.source`);
      l.evidence.forEach((e) => need(src, e, `universe ${u.id}.lineage.evidence`));
      if (l.universe === u.id) errors.push(`universe ${u.id}.lineage points at itself`);
    }
  }
  const franchises = new Set(universes.filter((u) => u.role === "franchise").map((u) => u.id));
  for (const p of projects) {
    need(uni, p.universe, `project ${p.id}.universe`);
    if (franchises.has(p.universe)) errors.push(`project ${p.id} is assigned to franchise grouping ${p.universe}, not a universe`);
    p.storylines.forEach((s) => need(story, s, `project ${p.id}.storylines`));
    p.sources.forEach((s) => need(src, s, `project ${p.id}.sources`));
    p.dateHistory.forEach((d) => need(src, d.source, `project ${p.id}.dateHistory`));
    if (!canon[p.id]) errors.push(`project ${p.id} has no canon classification`);
    if (isOut(p) && !p.release) errors.push(`project ${p.id} is ${p.status} but has no release date`);
  }
  for (const s of storylines) s.ordered?.forEach((pid) => need(ids, pid, `storyline ${s.id}.ordered`));

  const historyIds = new Set<string>();
  for (const h of history) {
    if (historyIds.has(h.id)) errors.push(`duplicate history id ${h.id}`);
    historyIds.add(h.id);
  }

  const seasonKeys = new Set<string>();
  for (const s of seasons) {
    need(ids, s.project, "season.project");
    const key = `${s.project}#${s.season}`;
    if (seasonKeys.has(key)) errors.push(`duplicate season ${key}`);
    seasonKeys.add(key);
    if (s.announcedSource) need(src, s.announcedSource, `season ${key}.announcedSource`);
    if (s.releaseTime) need(src, s.releaseTime.source, `season ${key}.releaseTime`);
    if (s.nextSeason?.source) need(src, s.nextSeason.source, `season ${key}.nextSeason`);
    if (s.nextSeason?.project) need(ids, s.nextSeason.project, `season ${key}.nextSeason.project`);
    for (const e of s.episodes) {
      e.characters.forEach((c) => need(chars, c, `episode ${key}.${e.number}`));
      e.connections.forEach((c) => need(ids, c, `episode ${key}.${e.number}`));
    }
  }

  const seen = new Set<string>();
  for (const c of connections) {
    need(ids, c.from, "connection.from");
    need(ids, c.to, "connection.to");
    if (c.source !== "on-screen") need(src, c.source, `connection ${c.from}>${c.to}`);
    if (c.from === c.to) errors.push(`connection ${c.from} links to itself`);
    const key = `${c.from}>${c.to}>${c.type}`;
    if (seen.has(key)) errors.push(`duplicate connection ${key}`);
    seen.add(key);
  }
  for (const c of characters) {
    need(uni, c.universe, `character ${c.id}.universe`);
    c.appearances.forEach((a) => need(ids, a, `character ${c.id}.appearances`));
    c.relationships.forEach(([r]) => need(chars, r, `character ${c.id}.relationships`));
    c.upcoming.forEach(([u]) => need(ids, u, `character ${c.id}.upcoming`));
  }
  for (const u of upcomingFile.entries) {
    need(ids, u.project, "upcoming.project");
    u.sources.forEach((s) => need(src, s, `upcoming ${u.project}.sources`));
  }
  upcomingFile.alsoListed.forEach((a) => need(src, a.source, "upcoming.alsoListed"));
  for (const p of projects)
    if (!isOut(p) && !upcomingFile.entries.some((u) => u.project === p.id))
      errors.push(`${p.status} project ${p.id} has no entry in upcoming.json`);

  if (errors.length) throw new Error(`Data integrity errors:\n- ${errors.join("\n- ")}`);

  return {
    projects,
    seasons,
    characters,
    connections,
    canon,
    universes,
    storylines,
    sources,
    upcoming: upcomingFile.entries,
    alsoListed: upcomingFile.alsoListed,
    history,
    review,
    verification,
    syncState,
    lastVerified: { canon: canonFile.lastVerified, upcoming: upcomingFile.lastVerified },
  };
}
