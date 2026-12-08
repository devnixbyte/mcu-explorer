import {
  isOfficial,
  isOut,
  type Character,
  type Confidence,
  type Connection,
  type ConnectionType,
  type Continuity,
  type Dataset,
  type Episode,
  type Project,
  type ProjectStatus,
  type ProjectType,
  type Season,
  type Tier,
} from "./schema";
import { designationKey, universeLabel } from "./designations";
import { seasonState, type SeasonState } from "./sync/season";

/** Pure functions over the dataset. Shared by server components, client components and tests. */

export const CONTINUITY_LABEL: Record<Continuity, string> = {
  "mcu-sacred-timeline": "MCU Sacred Timeline",
  "mcu-alternate-timeline": "MCU Alternate Timeline",
  "mcu-multiverse": "MCU Multiverse",
  "fox-x-men": "Fox X-Men Continuity",
  raimi: "Raimi Spider-Man Continuity",
  webb: "Webb Spider-Man Continuity",
  "sony-spider-man-universe": "Sony Spider-Man Universe",
  "spider-verse": "Spider-Verse Animated Continuity",
  "marvel-tv-legacy": "Marvel Television Legacy Continuity",
  "fantastic-four": "Fantastic Four Continuity",
  "other-marvel": "Other Marvel Continuity",
  "canon-unclear": "Canon Status Unclear",
};
/** Canon continuity colours, aligned with the universe palette (data/universes.json). */
export const CONTINUITY_COLOR: Record<Continuity, string> = {
  "mcu-sacred-timeline": "#e54855",
  "mcu-alternate-timeline": "#ad99fb",
  "mcu-multiverse": "#f1be7e",
  "fox-x-men": "#f5d933",
  raimi: "#fe9793",
  webb: "#e959b2",
  "sony-spider-man-universe": "#6f93bf",
  "spider-verse": "#40daa6",
  "marvel-tv-legacy": "#248a78",
  "fantastic-four": "#1df0f8",
  "other-marvel": "#b6b8ca",
  "canon-unclear": "#e8e4dc",
};
export const CONTINUITY_DEFINITION: Record<Continuity, string> = {
  "mcu-sacred-timeline": "The main MCU continuity (Earth-616), as placed by Marvel Studios.",
  "mcu-alternate-timeline": "An MCU reality that branches from Sacred Timeline events.",
  "mcu-multiverse": "Officially part of the MCU, but set mainly in another universe.",
  "fox-x-men": "20th Century Fox's X-Men films (Earth-10005).",
  raimi: "Sam Raimi's Spider-Man trilogy.",
  webb: "Marc Webb's The Amazing Spider-Man films.",
  "sony-spider-man-universe": "Sony's live-action films around Spider-Man characters.",
  "spider-verse": "Sony Pictures Animation's Spider-Verse films.",
  "marvel-tv-legacy": "Marvel Television's ABC, Hulu and Freeform series.",
  "fantastic-four": "The Fantastic Four's universe in First Steps (Earth-828).",
  "other-marvel": "Another Marvel continuity, separate from those above.",
  "canon-unclear": "Announced, but its universe or canon status has not been established.",
};
export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  "officially-confirmed": "Officially confirmed",
  "officially-connected": "Officially connected",
  "strongly-supported": "Strongly supported",
  unconfirmed: "Unconfirmed",
  "fan-theory": "Fan theory",
};
export const CONFIDENCE_COLOR: Record<Confidence, string> = {
  "officially-confirmed": "#34d399",
  "officially-connected": "#60a5fa",
  "strongly-supported": "#fbbf24",
  unconfirmed: "#a1a1aa",
  "fan-theory": "#f0abfc",
};
export const CONFIDENCE_DEFINITION: Record<Confidence, string> = {
  "officially-confirmed": "Stated by the studio, listed in an official timeline, or shown plainly on screen.",
  "officially-connected": "A separate continuity that is officially linked to the MCU on screen or by the studio.",
  "strongly-supported": "Not stated outright, but strongly supported by what is on screen or announced.",
  unconfirmed: "No established link; treated as separate until shown otherwise.",
  "fan-theory": "A fan reading with no official support. Never used for watch orders.",
};
export const STATUS_LABEL: Record<ProjectStatus, string> = {
  released: "Released",
  completed: "Completed",
  ongoing: "Ongoing",
  upcoming: "Upcoming",
  "in-production": "In production",
  "post-production": "Post-production",
  "in-development": "In development",
  delayed: "Delayed",
  cancelled: "Cancelled",
  unconfirmed: "Unconfirmed",
};
export const STATUS_COLOR: Record<ProjectStatus, string> = {
  released: "#34d399",
  completed: "#34d399",
  ongoing: "#38bdf8",
  upcoming: "#e54855",
  "in-production": "#f0b44d",
  "post-production": "#fb923c",
  "in-development": "#a78bfa",
  delayed: "#fbbf24",
  cancelled: "#71717a",
  unconfirmed: "#d4d4d8",
};
export const STATUS_DEFINITION: Record<ProjectStatus, string> = {
  released: "The film or special has premiered.",
  completed: "Every announced episode has been released.",
  ongoing: "Episodes are currently being released.",
  upcoming: "Officially announced and awaiting release.",
  "in-production": "Filming or animation is under way.",
  "post-production": "Principal production is finished.",
  "in-development": "Officially in development; not yet filming.",
  delayed: "A previously announced date has been withdrawn or moved.",
  cancelled: "Will not be made or continued.",
  unconfirmed: "Reported but not officially confirmed.",
};
const SHORT_CONTINUITY: Partial<Record<Continuity, string>> = {
  "mcu-sacred-timeline": "MCU",
  "mcu-alternate-timeline": "MCU alt. timeline",
  "mcu-multiverse": "MCU multiverse",
  "canon-unclear": "Unclear",
};
export const continuityShort = (c: Continuity) =>
  SHORT_CONTINUITY[c] ?? CONTINUITY_LABEL[c].replace(/ Continuity$| Universe$/, "");

/** Today's date (UTC) as YYYY-MM-DD. */
export const todayIso = () => new Date().toISOString().slice(0, 10);

export const TYPE_LABEL: Record<ProjectType, string> = {
  movie: "Film",
  series: "Series",
  animated: "Animation",
  special: "Special",
  short: "Shorts",
};
export const CONNECTION_LABEL: Record<ConnectionType, string> = {
  continues: "Story continues",
  sequel: "Direct sequel / prequel",
  "alternate-timeline": "Alternate timeline",
  "sets-up": "Sets up",
  character: "Shared character",
  multiverse: "Multiverse link",
  references: "Reference",
  thematic: "Indirect / thematic",
};
export const CONNECTION_COLOR: Record<ConnectionType, string> = {
  continues: "#e54855",
  sequel: "#ff8f93",
  "alternate-timeline": "#c084fc",
  "sets-up": "#f5a524",
  character: "#38bdf8",
  multiverse: "#a78bfa",
  references: "#71717a",
  thematic: "#52525b",
};
export const TIER_LABEL: Record<Tier, string> = {
  essential: "Essential",
  recommended: "Recommended",
  optional: "Optional",
};

export const year = (p: Project) => (p.release ? Number(p.release.slice(0, 4)) : null);

export function formatDate(iso: string | null, fallback = "Date not announced") {
  if (!iso) return fallback;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export const byRelease = (a: Project, b: Project) =>
  (a.release ?? "9999").localeCompare(b.release ?? "9999") || a.title.localeCompare(b.title);

export interface Index {
  project: Map<string, Project>;
  character: Map<string, Character>;
  incoming: Map<string, Connection[]>;
  outgoing: Map<string, Connection[]>;
  charactersIn: Map<string, Character[]>;
}

const indexCache = new WeakMap<Dataset, Index>();
export function indexOf(data: Dataset): Index {
  const hit = indexCache.get(data);
  if (hit) return hit;
  const ix: Index = {
    project: new Map(data.projects.map((p) => [p.id, p])),
    character: new Map(data.characters.map((c) => [c.id, c])),
    incoming: new Map(),
    outgoing: new Map(),
    charactersIn: new Map(),
  };
  const push = <T>(m: Map<string, T[]>, k: string, v: T) => {
    const list = m.get(k);
    if (list) list.push(v);
    else m.set(k, [v]);
  };
  for (const c of data.connections) {
    push(ix.outgoing, c.from, c);
    push(ix.incoming, c.to, c);
  }
  for (const ch of data.characters) for (const a of ch.appearances) push(ix.charactersIn, a, ch);
  indexCache.set(data, ix);
  return ix;
}

/** First appearance = earliest released project the character appears in. */
export function firstAppearance(data: Dataset, c: Character): Project | undefined {
  const ix = indexOf(data);
  return c.appearances.map((id) => ix.project.get(id)!).sort(byRelease)[0];
}

export interface Linked {
  project: Project;
  connection: Connection;
}

const STORY: ConnectionType[] = ["continues", "sequel", "sets-up", "multiverse"];

/** The three relationship lists shown on every project page. */
export function relations(data: Dataset, id: string) {
  const ix = indexOf(data);
  const inc = ix.incoming.get(id) ?? [];
  const out = ix.outgoing.get(id) ?? [];
  const link = (c: Connection, other: string): Linked => ({ project: ix.project.get(other)!, connection: c });
  const sort = (l: Linked[]) => l.sort((a, b) => byRelease(a.project, b.project));
  const solid = (c: Connection) => isOfficial(c);
  return {
    /** Watch these first: confirmed story links pointing at this project. */
    before: sort(inc.filter((c) => STORY.includes(c.type) && solid(c)).map((c) => link(c, c.from))),
    /** Where the storyline goes next. */
    after: sort(out.filter((c) => STORY.includes(c.type) && solid(c)).map((c) => link(c, c.to))),
    /** Softer links in either direction, including interpretations and theories. */
    related: sort([
      ...inc.filter((c) => !STORY.includes(c.type) || !solid(c)).map((c) => link(c, c.from)),
      ...out.filter((c) => !STORY.includes(c.type) || !solid(c)).map((c) => link(c, c.to)),
    ]),
  };
}

export function neighbours(data: Dataset, id: string): Set<string> {
  const ix = indexOf(data);
  const set = new Set<string>();
  (ix.incoming.get(id) ?? []).forEach((c) => set.add(c.from));
  (ix.outgoing.get(id) ?? []).forEach((c) => set.add(c.to));
  return set;
}

export function introducedIn(data: Dataset, p: Project): Character[] {
  return (indexOf(data).charactersIn.get(p.id) ?? []).filter((c) => firstAppearance(data, c)?.id === p.id);
}
export function returningIn(data: Dataset, p: Project): Character[] {
  return (indexOf(data).charactersIn.get(p.id) ?? []).filter((c) => firstAppearance(data, c)?.id !== p.id);
}

// ---------- Watch orders ----------

export type OrderMode =
  "release" | "theatrical" | "chronological" | "essential" | "character" | "multiverse" | "universe";

/** MCU continuities: the Sacred Timeline and the officially-MCU branches. */
export const isMcu = (data: Dataset, p: Project) =>
  ["mcu-sacred-timeline", "mcu-alternate-timeline", "mcu-multiverse", "fantastic-four"].includes(
    data.canon[p.id].continuity,
  ) && data.canon[p.id].confidence !== "unconfirmed";

export function watchOrder(
  data: Dataset,
  mode: OrderMode,
  opts: { character?: string; universe?: string } = {},
): Project[] {
  const out = data.projects.filter(isOut);
  const sacred = (p: Project) => data.canon[p.id].continuity === "mcu-sacred-timeline";
  const ix = indexOf(data);
  switch (mode) {
    case "release":
      // Everything with an official MCU tie: MCU continuities plus officially connected ones.
      return out
        .filter((p) => isMcu(data, p) || data.canon[p.id].confidence === "officially-connected")
        .sort(byRelease);
    case "theatrical":
      return out
        .filter((p) => p.type === "movie" && (isMcu(data, p) || data.canon[p.id].confidence === "officially-connected"))
        .sort(byRelease);
    case "chronological":
      return out.filter((p) => p.chrono !== null && sacred(p)).sort((a, b) => a.chrono! - b.chrono! || byRelease(a, b));
    case "essential":
      return out.filter((p) => p.tier === "essential" && p.phase !== null).sort(byRelease);
    case "character": {
      const c = opts.character ? ix.character.get(opts.character) : undefined;
      return c
        ? c.appearances
            .map((id) => ix.project.get(id)!)
            .filter(isOut)
            .sort(byRelease)
        : [];
    }
    case "universe":
      return opts.universe ? out.filter((p) => p.universe === opts.universe).sort(byRelease) : [];
    case "multiverse":
      return out
        .filter(
          (p) =>
            p.storylines.includes("multiverse") ||
            ((ix.outgoing.get(p.id) ?? []).some((c) => c.type === "multiverse" && isOfficial(c)) &&
              data.canon[p.id].confidence === "officially-connected"),
        )
        .sort(byRelease);
  }
}

// ---------- Seasons & episodes ----------

export const seasonsOf = (data: Dataset, projectId: string): Season[] =>
  data.seasons.filter((s) => s.project === projectId).sort((a, b) => a.season - b.season);

export interface SeriesProgress {
  seasons: (SeasonState & { season: Season })[];
  total: number;
  released: number;
  remaining: number;
  premiere: string | null;
  finale: string | null;
  /** Share of announced episodes released, 0–1; null when the episode count is unknown. */
  completion: number | null;
}

export function seriesProgress(data: Dataset, projectId: string, today = todayIso()): SeriesProgress | null {
  const ss = seasonsOf(data, projectId);
  if (!ss.length) return null;
  const seasons = ss.map((season) => ({ ...seasonState(season, today), season }));
  const total = seasons.reduce((n, s) => n + s.total, 0);
  const released = seasons.reduce((n, s) => n + s.released, 0);
  const premieres = seasons.map((s) => s.premiere).filter(Boolean) as string[];
  const last = seasons.at(-1)!;
  return {
    seasons,
    total,
    released,
    remaining: Math.max(total - released, 0),
    premiere: premieres.sort()[0] ?? null,
    finale: last.finale,
    completion: total ? released / total : null,
  };
}

export interface EpisodeRow {
  project: Project;
  season: Season;
  episode: Episode;
  released: boolean;
}

/** Every catalogued episode, in release order. */
export function episodeTimeline(data: Dataset, today = todayIso()): EpisodeRow[] {
  const ix = indexOf(data);
  return data.seasons
    .flatMap((season) =>
      season.episodes.map((episode) => ({
        project: ix.project.get(season.project)!,
        season,
        episode,
        released: !!episode.date && episode.date <= today,
      })),
    )
    .sort(
      (a, b) =>
        (a.episode.date ?? "9999").localeCompare(b.episode.date ?? "9999") ||
        a.project.title.localeCompare(b.project.title) ||
        a.season.season - b.season.season ||
        a.episode.number - b.episode.number,
    );
}

/** Position within a named, ordered arc (e.g. the WandaVision trilogy). */
export function arcsOf(data: Dataset, projectId: string) {
  const ix = indexOf(data);
  return data.storylines
    .filter((s) => s.ordered?.includes(projectId))
    .map((s) => {
      const i = s.ordered!.indexOf(projectId);
      return {
        storyline: s,
        index: i,
        count: s.ordered!.length,
        prev: i > 0 ? ix.project.get(s.ordered![i - 1]) : undefined,
        next: ix.project.get(s.ordered![i + 1]),
      };
    });
}

export type Depth = "essential" | "recommended" | "complete";
export interface WatchItem {
  project: Project;
  /** Why this is on the list. */
  reason: string;
  target: boolean;
}

/**
 * Builds a personalised watchlist: everything needed to follow the chosen targets.
 * Walks confirmed story links backwards from each target, then trims by depth:
 *  - essential:   direct prerequisites of a target, plus anything marked "essential"
 *  - recommended: also anything marked "recommended"
 *  - complete:    every prerequisite, including shared-character links
 */
export function buildWatchlist(
  data: Dataset,
  targets: string[],
  depth: Depth,
  opts: { includeLegacy?: boolean; skip?: string[] } = {},
): WatchItem[] {
  const ix = indexOf(data);
  const follow: ConnectionType[] =
    depth === "complete"
      ? ["continues", "sequel", "sets-up", "multiverse", "character"]
      : ["continues", "sequel", "sets-up", "multiverse"];
  const reason = new Map<string, string>();
  const direct = new Set<string>();
  const queue: string[] = [];
  for (const t of targets) {
    if (!ix.project.has(t)) continue;
    reason.set(t, "Your pick");
    queue.push(t);
  }
  while (queue.length) {
    const id = queue.shift()!;
    for (const c of ix.incoming.get(id) ?? []) {
      if (!isOfficial(c) || !follow.includes(c.type)) continue;
      if (targets.includes(id) && c.type === "continues") direct.add(c.from);
      if (reason.has(c.from)) continue;
      reason.set(c.from, `Leads into ${ix.project.get(id)!.title}: ${c.note}`);
      queue.push(c.from);
    }
  }
  const skip = new Set(opts.skip ?? []);
  return [...reason.keys()]
    .map((id) => ix.project.get(id)!)
    .filter((p) => {
      if (targets.includes(p.id)) return true;
      if (skip.has(p.id) || !isOut(p)) return false;
      if (!opts.includeLegacy && p.phase === null && data.canon[p.id].continuity !== "mcu-sacred-timeline")
        return false;
      if (depth === "complete") return true;
      if (direct.has(p.id) || p.tier === "essential") return true;
      return depth === "recommended" && p.tier === "recommended";
    })
    .sort(byRelease)
    .map((project) => ({ project, reason: reason.get(project.id)!, target: targets.includes(project.id) }));
}

// ---------- Search ----------

export type SearchKind = "project" | "upcoming" | "character" | "actor" | "universe" | "storyline";
export interface SearchResult {
  kind: SearchKind;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  score: number;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .trim();

function score(haystack: string, q: string): number {
  const h = norm(haystack);
  if (!h || !q) return 0;
  if (h === q) return 100;
  if (h.startsWith(q)) return 80;
  if (h.split(" ").some((w) => w.startsWith(q))) return 60;
  if (h.includes(q)) return 45;
  const words = q.split(" ");
  return words.length > 1 && words.every((w) => h.includes(w)) ? 35 : 0;
}

/** In-memory search across everything. The Postgres path uses full-text search instead. */
export function search(data: Dataset, query: string, limit = 24): SearchResult[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const out: SearchResult[] = [];
  const uni = new Map(data.universes.map((u) => [u.id, u]));
  for (const p of data.projects) {
    const s = Math.max(score(p.title, q), score(p.directors.join(" "), q) * 0.5);
    if (s)
      out.push({
        kind: isOut(p) ? "project" : "upcoming",
        id: p.id,
        title: p.title,
        subtitle: `${TYPE_LABEL[p.type]} · ${year(p) ?? "Undated"} · ${STATUS_LABEL[p.status]} · ${continuityShort(data.canon[p.id].continuity)}`,
        href: `/projects/${p.id}`,
        score: s + (isOut(p) ? 1 : 0),
      });
  }
  const actors = new Map<string, { score: number; roles: string[]; href: string }>();
  for (const c of data.characters) {
    const s = Math.max(score(c.name, q), score(c.alias, q));
    if (s)
      out.push({
        kind: "character",
        id: c.id,
        title: c.name,
        subtitle: [c.alias, uni.get(c.universe) && universeLabel(uni.get(c.universe)!)].filter(Boolean).join(" · "),
        href: `/characters/${c.id}`,
        score: s + 0.5,
      });
  }
  const addActor = (name: string, role: string, href: string) => {
    const s = score(name, q);
    if (!s) return;
    const clean = name.replace(/\s*\(.*\)$/, "");
    const cur = actors.get(clean) ?? { score: s, roles: [], href };
    if (!cur.roles.includes(role)) cur.roles.push(role);
    actors.set(clean, cur);
  };
  for (const c of data.characters) c.actors.forEach((a) => addActor(a, c.name, `/characters/${c.id}`));
  for (const p of data.projects)
    p.cast.forEach(([a, role]) => addActor(a, role.replace(/\s*\(.*\)$/, ""), `/projects/${p.id}`));
  for (const [name, a] of actors)
    out.push({
      kind: "actor",
      id: name,
      title: name,
      subtitle: `Plays ${a.roles.slice(0, 3).join(", ")}`,
      href: a.href,
      score: a.score * 0.9,
    });
  // Universes: by Earth number (an exact match like "Earth-616" or "616" ranks first), name,
  // tagline and description (which names the franchise, e.g. "Venom", "Fox").
  const qKey = /\d/.test(q) ? designationKey(q) : "";
  for (const u of data.universes) {
    const numbers = [u.earth.primary, ...u.earth.alternates].filter((d) => !!d);
    const exact = qKey ? numbers.find((d) => designationKey(d!.number) === qKey) : undefined;
    const s = exact
      ? 100
      : Math.max(score(u.name, q), score(u.tagline, q), score(u.description, q) * 0.6, ...numbers.map((d) => score(d!.number, q)));
    if (s)
      out.push({
        kind: "universe",
        id: u.id,
        title: u.earth.primary ? `${u.earth.primary.number} · ${u.name}` : u.name,
        subtitle:
          exact && exact !== u.earth.primary
            ? `${exact.number} (${exact.type === "unconfirmed" ? "unconfirmed" : "also used"}) · ${u.tagline}`
            : u.earth.primary
              ? u.tagline
              : `${u.tagline} · Earth designation not officially confirmed`,
        href: `/universes/${u.id}`,
        score: s * (exact ? 1 : 0.85),
      });
  }
  for (const st of data.storylines) {
    const s = score(st.name, q);
    if (s)
      out.push({
        kind: "storyline",
        id: st.id,
        title: st.name,
        subtitle: st.description,
        href: `/projects?storyline=${st.id}`,
        score: s * 0.85,
      });
  }
  return out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}

// ---------- Project filters (used by the Projects page and the graph) ----------

export interface Filters {
  q?: string;
  continuity?: string[];
  confidence?: string[];
  status?: string[];
  type?: string[];
  universe?: string[];
  phase?: string[];
  storyline?: string[];
  character?: string;
  from?: number;
  to?: number;
}

export function filterProjects(data: Dataset, f: Filters): Project[] {
  const ix = indexOf(data);
  const q = f.q ? norm(f.q) : "";
  const charSet = f.character
    ? new Set([
        ...(ix.character.get(f.character)?.appearances ?? []),
        ...(ix.character.get(f.character)?.upcoming.map(([id]) => id) ?? []),
      ])
    : null;
  const has = (list: string[] | undefined, v: string) => !list?.length || list.includes(v);
  return data.projects.filter((p) => {
    const y = year(p);
    if (
      q &&
      !norm(`${p.title} ${p.cast.flat().join(" ")} ${p.directors.join(" ")} ${p.showrunners.join(" ")}`).includes(q)
    )
      return false;
    if (!has(f.continuity, data.canon[p.id].continuity)) return false;
    if (!has(f.confidence, data.canon[p.id].confidence)) return false;
    if (!has(f.status, p.status)) return false;
    if (!has(f.type, p.type)) return false;
    if (!has(f.universe, p.universe)) return false;
    if (!has(f.phase, p.phase === null ? "none" : String(p.phase))) return false;
    if (f.storyline?.length && !f.storyline.some((s) => p.storylines.includes(s))) return false;
    if (charSet && !charSet.has(p.id)) return false;
    if (f.from && (y === null || y < f.from)) return false;
    if (f.to && (y === null || y > f.to)) return false;
    return true;
  });
}
