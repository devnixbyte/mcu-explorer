import { byRelease, indexOf, isMcu, seasonsOf, todayIso } from "../derive";
import { isOfficial, isOut, type Connection, type ConnectionType, type Dataset, type Project, type Tier } from "../schema";

/**
 * Watch Guide planning. Everything here reads the shared project database (ids, release dates,
 * runtimes, seasons, canon, connections); nothing is duplicated, and nothing is user-specific.
 * User progress lives in ./store.ts.
 */

// ---------- Viewing paths ----------

/** How important a title is for the plan: from the confirmed connections when a goal is set, otherwise the curated tier. */
export type Relevance = Tier;
export const RELEVANCE_RANK: Record<Relevance, number> = { essential: 0, recommended: 1, optional: 2 };
export const RELEVANCE_LABEL: Record<Relevance, string> = {
  essential: "Essential",
  recommended: "Recommended",
  optional: "Optional",
};
export const RELEVANCE_DEFINITION: Record<Relevance, string> = {
  essential: "Directly important to understanding your goal.",
  recommended: "Adds meaningful story context.",
  optional: "Extra background or character development.",
};

export type PathId = "official-doomsday" | "essential" | "complete" | "infinity" | "multiverse" | "wandavision" | "street" | "deadpool" | "custom";

export interface PathDef {
  id: PathId;
  name: string;
  blurb: string;
  /** Goal set when the path is chosen; null keeps the current goal. */
  targets: string[] | null;
  /** Whether Fox, Sony and other non-MCU continuities are included by default. */
  legacy: boolean;
  /** Follow shared-character links as well as story links when walking back from a goal. */
  characters: boolean;
  /** Which titles belong to the path (custom lists hold their own). */
  scope?: (data: Dataset, p: Project) => boolean;
  /** Project whose artwork represents the path. */
  cover: string;
  /** A fixed, published list (e.g. a studio's official watchlist), used as is; ignores scope and goal walking. */
  items?: string[];
  /** Where a fixed list comes from. */
  source?: { label: string; url: string; checked: string };
}

/**
 * Disney+'s "Countdown to Avengers: Doomsday" collection, as reported by 9to5Marvel (15 titles,
 * updated 30 Nov 2026) and Looper (21 Aug 2026). Popped News (28 Nov 2026) also lists VisionQuest;
 * 9to5Marvel does not, and the Disney+ page could not be read from India, so VisionQuest is left out.
 */
export const DOOMSDAY_OFFICIAL = [
  "x-men",
  "x2",
  "captain-america-first-avenger",
  "the-avengers",
  "infinity-war",
  "endgame",
  "loki",
  "shang-chi",
  "no-way-home",
  "multiverse-of-madness",
  "wakanda-forever",
  "deadpool-and-wolverine",
  "brave-new-world",
  "thunderbolts",
  "fantastic-four-first-steps",
];

const has = (p: Project, ...ids: string[]) => p.storylines.some((s) => ids.includes(s));
const FOX = (p: Project) => p.universe.startsWith("fox-") || p.universe === "earth-10005";

export const PATHS: PathDef[] = [
  {
    id: "official-doomsday",
    name: "Official: Road to Doomsday",
    blurb: "Disney+'s own 15-title countdown list for Avengers: Doomsday, X-Men films included.",
    targets: ["avengers-doomsday"],
    legacy: true,
    characters: false,
    items: DOOMSDAY_OFFICIAL,
    source: { label: "Disney+ “Countdown to Avengers: Doomsday”, as reported by 9to5Marvel", url: "https://www.9to5marvel.com/what-to-watch-before-avengers-doomsday/", checked: "2026-12-04" },
    cover: "avengers-doomsday",
  },
  {
    id: "essential",
    name: "The Essential MCU",
    blurb: "Only the key films and series, and the direct prerequisites of your goal.",
    targets: null,
    legacy: false,
    characters: false,
    scope: (_, p) => p.tier === "essential" && p.phase !== null,
    cover: "the-avengers",
  },
  {
    id: "complete",
    name: "The Complete MCU",
    blurb: "Every relevant MCU film and series, including character links to your goal.",
    targets: null,
    legacy: false,
    characters: true,
    scope: (data, p) => isMcu(data, p) || data.canon[p.id].confidence === "officially-connected",
    cover: "endgame",
  },
  {
    id: "infinity",
    name: "Infinity Saga",
    blurb: "The Infinity Stones and Thanos, from Iron Man to Endgame.",
    targets: ["endgame"],
    legacy: false,
    characters: false,
    scope: (_, p) => has(p, "infinity-saga", "infinity-stones"),
    cover: "infinity-war",
  },
  {
    id: "multiverse",
    name: "Multiverse Saga",
    blurb: "Variants, incursions and the road to the next Avengers films.",
    targets: ["avengers-doomsday"],
    legacy: false,
    characters: false,
    scope: (_, p) => has(p, "multiverse-saga", "multiverse", "kang-tva"),
    cover: "loki",
  },
  {
    id: "wandavision",
    name: "WandaVision Journey",
    blurb: "Wanda, Vision and the series that continue their story.",
    targets: ["visionquest"],
    legacy: false,
    characters: false,
    scope: (_, p) => has(p, "wanda-vision", "wandavision-trilogy") || WANDA_TRILOGY.has(p.id),
    cover: "wandavision",
  },
  {
    id: "street",
    name: "Street-Level Marvel",
    blurb: "Daredevil, Jessica Jones, Luke Cage, Iron Fist and the heroes of Hell's Kitchen.",
    targets: [],
    legacy: true,
    characters: false,
    scope: (_, p) => has(p, "street-level"),
    cover: "daredevil-born-again",
  },
  {
    id: "deadpool",
    name: "Deadpool & Wolverine",
    blurb: "Fox's X-Men history, Deadpool, and the crossover into the MCU.",
    targets: ["deadpool-and-wolverine"],
    legacy: true,
    characters: false,
    scope: (_, p) => FOX(p),
    cover: "deadpool-and-wolverine",
  },
  {
    id: "custom",
    name: "Custom Watchlist",
    blurb: "Your own selection, in your own order.",
    targets: [],
    legacy: true,
    characters: false,
    cover: "",
  },
];
const WANDA_TRILOGY = new Set(["wandavision", "agatha-all-along", "visionquest"]);
export const pathById = (id: PathId) => PATHS.find((p) => p.id === id) ?? PATHS[0];

// ---------- Prerequisites ----------

const STORY: ConnectionType[] = ["continues", "sequel", "sets-up", "multiverse"];

export interface PlanItem {
  project: Project;
  relevance: Relevance;
  /** Why this title is on the list. */
  reason: string;
  target: boolean;
  /** Included on a connection that is strongly supported but not officially confirmed. */
  uncertain: boolean;
  /** Story steps from the goal (0 for the goal itself, 1 for direct prerequisites); null outside goal planning. */
  depth: number | null;
}

const legacyOk = (data: Dataset, p: Project, legacy: boolean) =>
  legacy || p.phase !== null || data.canon[p.id].continuity === "mcu-sacred-timeline";

/**
 * Walks confirmed story links backwards from the goal(s) and grades each prerequisite.
 *  - Essential: leads straight into a goal (continues / sequel / sets it up), or a key title on the chain.
 *  - Recommended: on the chain of story links, and adds context.
 *  - Optional: reached only through a shared character, or a minor title further back.
 * Connections that are only strongly supported are kept as Optional and flagged; unconfirmed
 * readings and fan theories are never followed. Same-franchise membership alone is never a reason.
 */
export function prerequisites(
  data: Dataset,
  targets: string[],
  opts: { characters?: boolean; legacy?: boolean } = {},
): Map<string, PlanItem> {
  const ix = indexOf(data);
  const out = new Map<string, PlanItem>();
  const queue: { id: string; depth: number }[] = [];
  for (const t of targets) {
    const p = ix.project.get(t);
    if (!p) continue;
    out.set(t, { project: p, relevance: "essential", reason: "Your goal.", target: true, uncertain: false, depth: 0 });
    queue.push({ id: t, depth: 0 });
  }
  const follow = opts.characters ? [...STORY, "character" as const] : STORY;
  while (queue.length) {
    const { id, depth } = queue.shift()!;
    const here = ix.project.get(id)!;
    for (const c of ix.incoming.get(id) ?? []) {
      if (!follow.includes(c.type)) continue;
      const official = isOfficial(c);
      // Strongly supported links count only straight into a goal, and are flagged; weaker ones never count.
      if (!official && !(c.confidence === "strongly-supported" && depth === 0)) continue;
      const p = ix.project.get(c.from);
      // Another continuity's title is kept off unless it is officially confirmed to feed the goal directly
      // (e.g. Fox's X-Men films for Avengers: Doomsday).
      if (!p || !isOut(p) || targets.includes(p.id)) continue;
      if (!legacyOk(data, p, !!opts.legacy) && !(official && depth === 0 && c.type !== "character")) continue;
      const relevance = grade(p, c, depth + 1, official);
      const prev = out.get(p.id);
      if (prev && RELEVANCE_RANK[prev.relevance] <= RELEVANCE_RANK[relevance]) continue;
      out.set(p.id, {
        project: p,
        relevance,
        reason: reasonFor(c, here, depth === 0, official),
        target: false,
        uncertain: !official,
        depth: depth + 1,
      });
      if (!prev && official) queue.push({ id: p.id, depth: depth + 1 });
    }
  }
  return out;
}

/** Importance falls with distance: only titles that feed the goal directly (or one step removed, and key) are Essential. */
function grade(p: Project, c: Connection, depth: number, official: boolean): Relevance {
  if (!official || c.type === "character") return "optional";
  if (depth === 1 && (c.type === "continues" || c.type === "sequel")) return "essential";
  if (depth === 1) return p.tier === "optional" ? "recommended" : "essential";
  if (depth === 2) return p.tier;
  return p.tier === "essential" ? "recommended" : "optional";
}

function reasonFor(c: Connection, into: Project, direct: boolean, official: boolean): string {
  const note = c.note ? `: ${c.note}` : "";
  if (!official) return `Possibly sets up ${into.title} (strongly supported, not officially confirmed)${note}`;
  if (c.type === "character") return `Shares a character with ${into.title}${note}`;
  return `${direct ? "Leads directly into" : "Leads into"} ${into.title}${note}`;
}

export interface PlanInput {
  path: PathId;
  targets: string[];
  legacy: boolean;
  /** Custom list contents, in the user's order (custom path only). */
  custom?: string[];
}

/** The titles in a plan, unordered (see orderPlan). */
export function buildPlan(data: Dataset, input: PlanInput): PlanItem[] {
  const ix = indexOf(data);
  const path = pathById(input.path);
  if (path.id === "custom") {
    return (input.custom ?? [])
      .map((id) => ix.project.get(id))
      .filter((p): p is Project => !!p)
      .map((p) => ({ project: p, relevance: p.tier, reason: "Added to your watchlist.", target: false, uncertain: false, depth: null }));
  }
  if (path.items) {
    const goal = ix.project.get("avengers-doomsday");
    const list = path.items
      .map((id) => ix.project.get(id))
      .filter((p): p is Project => !!p)
      .map((p): PlanItem => ({ project: p, relevance: p.tier === "optional" ? "recommended" : p.tier, reason: "On Disney+'s official countdown list.", target: false, uncertain: false, depth: null }));
    return goal ? [...list, { project: goal, relevance: "essential", reason: "Your goal.", target: true, uncertain: false, depth: 0 }] : list;
  }
  const inScope = (p: Project) => path.scope!(data, p);
  if (input.targets.length) {
    const pre = prerequisites(data, input.targets, { characters: path.characters, legacy: input.legacy });
    const graded = [...pre.values()].filter((w) => {
      if (w.target || path.id === "complete") return true;
      // The essentials: what the goal needs, plus the key titles on its story chain (confirmed links only).
      if (path.id === "essential") return !w.uncertain && (w.relevance === "essential" || w.project.tier === "essential");
      // A themed path keeps its theme (below), plus whatever leads straight into the goal.
      return inScope(w.project) || w.depth === 1;
    });
    if (path.id === "essential" || path.id === "complete") return graded;
    // Themed paths: the whole theme up to the goal, even titles the goal does not need.
    const until = input.targets.map((t) => ix.project.get(t)?.release).filter(Boolean).sort().at(-1);
    const have = new Set(graded.map((w) => w.project.id));
    const theme = data.projects
      .filter((p) => !have.has(p.id) && isOut(p) && inScope(p) && legacyOk(data, p, input.legacy) && (!until || (p.release ?? "") <= until))
      .map((p): PlanItem => ({ project: p, relevance: "optional", reason: `Part of ${path.name}; not needed for your goal.`, target: false, uncertain: false, depth: null }));
    return [...graded, ...theme];
  }
  return data.projects
    .filter((p) => isOut(p) && inScope(p) && legacyOk(data, p, input.legacy))
    .map((p) => ({ project: p, relevance: p.tier, reason: themeReason(path), target: false, uncertain: false, depth: null }));
}

const themeReason = (path: PathDef) =>
  path.id === "essential" ? "A key MCU title." : path.id === "complete" ? "Part of the MCU." : `Part of ${path.name}.`;

// ---------- Viewing order ----------

export type ViewingMode = "release" | "chronological" | "story" | "custom";
export const MODE_LABEL: Record<ViewingMode, string> = {
  release: "Release order",
  chronological: "Chronological",
  story: "Story connections",
  custom: "Your order",
};
export const MODE_HINT: Record<ViewingMode, string> = {
  release: "As audiences saw them, by premiere date.",
  chronological:
    "By when each story is set in-universe. Titles with no verified in-universe placement come last, in release order.",
  story: "Each title comes after the titles it is confirmed to continue from; ties go by release date.",
  custom: "The order you arranged.",
};

/** Orders the plan. Release order never stands in for in-universe order, and vice versa. */
export function orderPlan(data: Dataset, items: PlanItem[], mode: ViewingMode): PlanItem[] {
  const rel = (a: PlanItem, b: PlanItem) => byRelease(a.project, b.project);
  switch (mode) {
    case "custom":
      return items;
    case "release":
      return [...items].sort(rel);
    case "chronological":
      return [...items].sort((a, b) => {
        const x = a.project.chrono;
        const y = b.project.chrono;
        if (x === null || y === null) return x === y ? rel(a, b) : x === null ? 1 : -1;
        return x - y || rel(a, b);
      });
    case "story": {
      const ix = indexOf(data);
      const ids = new Set(items.map((w) => w.project.id));
      const before = new Map(items.map((w) => [w.project.id, new Set<string>()]));
      for (const w of items)
        for (const c of ix.incoming.get(w.project.id) ?? [])
          if (isOfficial(c) && ["continues", "sequel", "sets-up"].includes(c.type) && ids.has(c.from) && c.from !== w.project.id)
            before.get(w.project.id)!.add(c.from);
      const left = [...items].sort(rel);
      const done = new Set<string>();
      const order: PlanItem[] = [];
      while (left.length) {
        // Earliest-released title whose prerequisites are all placed; on a cycle, just the earliest.
        let i = left.findIndex((w) => [...before.get(w.project.id)!].every((d) => done.has(d)));
        if (i < 0) i = 0;
        const [w] = left.splice(i, 1);
        done.add(w.project.id);
        order.push(w);
      }
      return order;
    }
  }
}

// ---------- Episodes, runtime and progress ----------

export interface EpisodeEntry {
  key: string;
  season: number;
  seasonLabel: string;
  number: number;
  title: string;
  date: string | null;
  released: boolean;
}

export const episodeKey = (project: string, season: number, number: number) => `${project}:${season}:${number}`;

export function episodesOf(data: Dataset, projectId: string, today = todayIso()): EpisodeEntry[] {
  return seasonsOf(data, projectId).flatMap((s) =>
    s.episodes.map((e) => ({
      key: episodeKey(projectId, s.season, e.number),
      season: s.season,
      seasonLabel: s.label ?? `Season ${s.season}`,
      number: e.number,
      title: e.title,
      date: e.date,
      released: !!e.date && e.date <= today,
    })),
  );
}

export const isEpisodic = (p: Project) => /episode|season|shorts/i.test(p.runtime);

/**
 * Estimated minutes per episode, used only because the database has no per-episode runtimes.
 * Shown to readers as an estimate, never as a fact.
 */
export const EPISODE_ESTIMATE = { live: 50, animated: 30, short: 4 } as const;

export interface WatchTime {
  /** Minutes, or null when unknown (unreleased, runtime not announced). */
  minutes: number | null;
  /** True when any part is estimated (episodes, "under N min"). */
  estimated: boolean;
  /** Released episodes, for series. */
  episodes: number | null;
}

export function watchTime(data: Dataset, p: Project, today = todayIso()): WatchTime {
  const film = p.runtime.match(/^(?:About )?(\d+) min/);
  if (film) return { minutes: Number(film[1]), estimated: false, episodes: null };
  const short = p.runtime.match(/under (\d+) min/);
  if (short) return { minutes: Number(short[1]), estimated: true, episodes: null };
  if (!isEpisodic(p) && !/Two-part/.test(p.runtime)) return { minutes: null, estimated: false, episodes: null };
  const eps = episodesOf(data, p.id, today).filter((e) => e.released).length;
  const count = eps || (isOut(p) ? Number(p.runtime.match(/(\d+) (?:episodes|shorts)/)?.[1] ?? (/Two-part/.test(p.runtime) ? 2 : 0)) : 0);
  if (!count) return { minutes: null, estimated: false, episodes: 0 };
  const per = /shorts/.test(p.runtime) ? EPISODE_ESTIMATE.short : p.type === "animated" ? EPISODE_ESTIMATE.animated : EPISODE_ESTIMATE.live;
  return { minutes: count * per, estimated: true, episodes: count };
}

export interface Completion {
  /** Watched units (episodes for series with episode data, else 0/1). */
  done: number;
  total: number;
  fraction: number;
  complete: boolean;
}

/**
 * A series is complete only when every released episode is watched (or it was ticked as a whole
 * before episode tracking existed); one watched episode never completes it.
 */
export function completionOf(p: Project, episodes: EpisodeEntry[], watched: ReadonlySet<string>, eps: ReadonlySet<string>): Completion {
  const released = episodes.filter((e) => e.released);
  if (watched.has(p.id)) return { done: released.length || 1, total: released.length || 1, fraction: 1, complete: true };
  if (!released.length) return { done: 0, total: 1, fraction: 0, complete: false };
  const done = released.filter((e) => eps.has(e.key)).length;
  return { done, total: released.length, fraction: done / released.length, complete: done === released.length };
}

export function formatMinutes(m: number | null, estimated = false): string {
  if (m === null) return "Runtime not announced";
  const h = Math.floor(m / 60);
  const min = Math.round(m % 60);
  const s = h ? `${h}h${min ? ` ${min}m` : ""}` : `${min}m`;
  return estimated ? `~${s}` : s;
}

// ---------- Filters and sorting ----------

export type Kind = "movie" | "series" | "animation" | "special";
export const KIND_LABEL: Record<Kind, string> = { movie: "Movies", series: "Series", animation: "Animation", special: "Specials" };
export const kindOf = (p: Project): Kind =>
  p.type === "animated" ? "animation" : p.type === "special" || p.type === "short" ? "special" : p.type === "series" ? "series" : "movie";

export type SortKey = "order" | "release" | "chrono" | "runtime" | "completion";
export const SORT_LABEL: Record<SortKey, string> = {
  order: "Watch order",
  release: "Release date",
  chrono: "Story chronology",
  runtime: "Runtime",
  completion: "Completion",
};

export interface Filters {
  kinds: Kind[];
  relevance: Relevance[];
  status: "all" | "watched" | "unwatched";
  universe: string;
  from: number | null;
  to: number | null;
  query: string;
}
export const NO_FILTERS: Filters = { kinds: [], relevance: [], status: "all", universe: "", from: null, to: null, query: "" };
export const filtersActive = (f: Filters) =>
  f.kinds.length + f.relevance.length > 0 || f.status !== "all" || !!f.universe || f.from !== null || f.to !== null || !!f.query.trim();

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function applyFilters(items: PlanItem[], f: Filters, complete: (id: string) => boolean): PlanItem[] {
  const q = fold(f.query.trim());
  return items.filter(({ project: p, relevance }) => {
    if (f.kinds.length && !f.kinds.includes(kindOf(p))) return false;
    if (f.relevance.length && !f.relevance.includes(relevance)) return false;
    if (f.status !== "all" && complete(p.id) !== (f.status === "watched")) return false;
    if (f.universe && p.universe !== f.universe) return false;
    const y = p.release ? Number(p.release.slice(0, 4)) : null;
    if (f.from !== null && (y === null || y < f.from)) return false;
    if (f.to !== null && (y === null || y > f.to)) return false;
    return !q || fold(p.title).includes(q);
  });
}

/** Re-sorts for display; "order" keeps the viewing-mode order (numbers always follow that order). */
export function sortItems(items: PlanItem[], key: SortKey, minutes: (id: string) => number | null, fraction: (id: string) => number): PlanItem[] {
  if (key === "order") return items;
  const s = [...items];
  const rel = (a: PlanItem, b: PlanItem) => byRelease(a.project, b.project);
  if (key === "release") return s.sort(rel);
  if (key === "chrono")
    return s.sort((a, b) => (a.project.chrono ?? Infinity) - (b.project.chrono ?? Infinity) || rel(a, b));
  if (key === "runtime") return s.sort((a, b) => (minutes(b.project.id) ?? -1) - (minutes(a.project.id) ?? -1));
  return s.sort((a, b) => fraction(a.project.id) - fraction(b.project.id) || 0);
}

// ---------- Neighbouring story links (for cards) ----------

/** The closest confirmed story link before and after a title, preferring titles in the same plan. */
export function storyNeighbours(data: Dataset, id: string, inPlan: ReadonlySet<string>) {
  const ix = indexOf(data);
  const story = (c: Connection) => isOfficial(c) && STORY.includes(c.type);
  const pick = (cs: Connection[], other: (c: Connection) => string) => {
    const ps = cs.filter(story).map((c) => ix.project.get(other(c))!).filter(Boolean);
    const sorted = ps.sort(byRelease);
    return sorted.filter((p) => inPlan.has(p.id)).at(-1) ?? sorted.at(-1) ?? null;
  };
  const after = (ix.outgoing.get(id) ?? []).filter(story).map((c) => ix.project.get(c.to)!).filter(Boolean).sort(byRelease);
  return {
    prev: pick(ix.incoming.get(id) ?? [], (c) => c.from),
    next: after.find((p) => inPlan.has(p.id)) ?? after[0] ?? null,
  };
}
