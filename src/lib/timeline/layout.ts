import { indexOf } from "../derive";
import { isOfficial, isOut, type Confidence, type Connection, type Dataset, type Project, type UniverseDef } from "../schema";

/**
 * Geometry for the multiverse timeline, derived entirely from the dataset: no project, universe or
 * relationship position is hard-coded. Pure functions, so they are unit-tested and the renderer
 * only draws what this returns.
 *
 * Model: time runs left to right; the Sacred Timeline is the centre lane; every other universe has
 * its own lane, which either branches off its parent at a recorded branch point or starts at its
 * own first record; cross-universe relationships are drawn as connections between records.
 */

/**
 * release: real-world release dates. chronological: in-universe placement (Sacred Timeline only;
 * nothing is guessed). episodes: every dated episode. universe: one branch in its own sequence.
 */
export type Order = "release" | "chronological" | "episodes" | "universe";

export interface TimelineFilters {
  movies: boolean;
  series: boolean;
  animation: boolean;
  specials: boolean;
  /** Released, ongoing or completed projects. */
  completed: boolean;
  /** Projects not yet released (any pre-release status, or cancelled). */
  upcoming: boolean;
  /** Only projects whose canon placement is officially confirmed or connected. */
  confirmedOnly: boolean;
  /** Include continuities other than the Sacred Timeline. */
  alternate: boolean;
}

export const DEFAULT_FILTERS: TimelineFilters = {
  movies: true,
  series: true,
  animation: true,
  specials: true,
  completed: true,
  upcoming: true,
  confirmedOnly: false,
  alternate: true,
};

export type Marker = "circle" | "diamond" | "hex" | "square";

export interface TimelineEvent {
  /** Project id, or `${project}#${season}.${episode}` for episodes. */
  id: string;
  project: Project;
  universe: string;
  x: number;
  y: number;
  r: number;
  marker: Marker;
  upcoming: boolean;
  major: boolean;
  episode?: { season: number; number: number; title: string; date: string | null };
  /** Date or in-universe placement shown in readouts. */
  stamp: string;
  /**
   * Label placement from collision detection. level 0: shown at every zoom (major records);
   * 1: from medium zoom; 2: close zoom only; 3: no room on the drawing, read on hover instead.
   */
  label: { dx: number; dy: number; anchor: "start" | "middle" | "end"; level: 0 | 1 | 2 | 3 };
  /** Episode counts for series records (drawn as a ring of ticks at close zoom). */
  episodes?: { total: number; released: number };
  /** In universe-specific order: a record from another branch that crosses over with this one. */
  crossing?: boolean;
}

export interface Lane {
  universe: string;
  name: string;
  code: string;
  color: string;
  lane: number;
  /** Centre-line path for the strand. */
  path: string;
  x0: number;
  x1: number;
  /** Connected to the centre strand by at least one official relationship (or is it). */
  official: boolean;
  main: boolean;
  /**
   * Place in the hierarchy: 1 the centre strand; 2 a major branch (split from the centre, or an
   * independent continuity); 3 a secondary branch (split from a branch, or not yet placed).
   */
  level: 1 | 2 | 3;
  /**
   * How the strand begins. "split": it derives from a record on its parent strand (an officially
   * established alternate-timeline / continues / sets-up relationship); "independent": the data
   * records no point of origin, so it starts at its own first record.
   */
  origin: "centre" | "split" | "independent";
  parent: string | null;
  /** Branch point on the parent strand, at the record the branch derives from. */
  split?: { x: number; y: number; record: string; title: string; length: number };
  /** Readout for the origin marker of an independent strand (from the universe's kind). */
  originLabel: string;
  events: TimelineEvent[];
  officialJunctions: number;
  inferredJunctions: number;
  /** Data-backed figure for the integrity readout: records whose canon placement is official. */
  officiallyPlaced: number;
  total: number;
}

export interface Junction {
  id: string;
  from: string;
  to: string;
  path: string;
  confidence: Confidence;
  official: boolean;
  type: Connection["type"];
  note: string;
  /** "split": the relationship a branch derives from (drawn by the branch itself); "crossing": routed. */
  role: "split" | "crossing";
  /** The full route from the source record (drawn when either end is selected). */
  trail: string;
  /** Universe whose lane the thread runs along before it bends (the earlier record's). */
  source: string;
  /** The stretch carried past the end of the source lane (a dormant thread), if any. */
  dormant?: string;
}

export interface Tick {
  x: number;
  label: string;
}

export interface TimelineLayout {
  strands: Lane[];
  junctions: Junction[];
  ticks: Tick[];
  width: number;
  top: number;
  bottom: number;
  /** Distance between neighbouring lanes. */
  laneStep: number;
  /** Projects hidden by the chosen chronology (e.g. other continuities have no in-universe dates). */
  omitted: number;
  /** The branch at the centre (the Sacred Timeline, or the branch read in universe-specific order). */
  centre: string;
  /** What the x axis measures. */
  basis: "release" | "in-universe" | "episodes";
}

// ---------------------------------------------------------------- helpers

/** A lane keeps its universe's colour in every view and under every filter. */
export function colorOf(data: Dataset, universe: string) {
  // The universe's own colour, as on the Universe map.
  return data.universes.find((u) => u.id === universe)?.color ?? "#71717a";
}

export function universeCode(u: UniverseDef) {
  // The official Earth number when there is one; otherwise initials (never presented as an Earth number).
  const n = u.earth.primary?.number.replace(/^Earth-/, "");
  if (n) return n;
  return u.id
    .split("-")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 4);
}

const marker = (p: Project): Marker =>
  p.type === "animated" ? "diamond" : p.type === "special" || p.type === "short" ? "hex" : p.type === "series" ? "square" : "circle";

const yearFraction = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return y + ((m - 1) * 30.4 + d) / 365;
};

/** Distance between neighbouring lanes (room for two rows of labels on each side). */
export const LANE_STEP = 124;

/** Relationship types through which one timeline derives from another, in order of strength. */
export const DERIVES = ["alternate-timeline", "continues", "sets-up"] as const;

/**
 * Height of a strand at x: its lane, except along the bend after a branch point, where it eases
 * (smoothstep) from the parent's lane into its own.
 */
export function strandY(s: { lane: number; split?: { x: number; y: number; length: number } }, x: number) {
  if (!s.split || x >= s.split.x + s.split.length) return s.lane;
  const t = Math.min(Math.max((x - s.split.x) / s.split.length, 0), 1);
  const e = t * t * (3 - 2 * t);
  return s.split.y + (s.lane - s.split.y) * e;
}

/** Smooth path through sampled points (Catmull-Rom converted to cubic Béziers). */
export function smooth(points: [number, number][]): string {
  if (points.length < 2) return "";
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Projects passing the type / status / canon filters. */
export function passes(data: Dataset, p: Project, f: TimelineFilters) {
  const typeOk =
    (p.type === "movie" && f.movies) ||
    (p.type === "series" && f.series) ||
    (p.type === "animated" && f.animation) ||
    ((p.type === "special" || p.type === "short") && f.specials);
  if (!typeOk) return false;
  if (isOut(p) ? !f.completed : !f.upcoming) return false;
  if (f.confirmedOnly && !isOfficial(data.canon[p.id])) return false;
  if (!f.alternate && p.universe !== "earth-616" && p.universe !== "tva") return false;
  return true;
}

// ---------------------------------------------------------------- the timeline

/** Per-character width of a label in drawing units (8.5px IBM Plex Mono with its tracking). */
const LABEL_CH = 5.5;
const labelText = (title: string) => (title.length > 26 ? `${title.slice(0, 25)}…` : title);

/**
 * Collision-aware label placement along each strand. Four slots per record (below, above, then a
 * second row each side); a label takes the first slot whose span is free. Major records are placed
 * first so they always get a label; labels in the second row only appear at close zoom; records
 * with no free slot are read from the hover readout instead of overprinting their neighbours.
 */
export function placeLabels(events: TimelineEvent[]) {
  const byStrand = new Map<string, TimelineEvent[]>();
  for (const e of events) if (!e.episode) byStrand.set(e.universe, [...(byStrand.get(e.universe) ?? []), e]);
  for (const list of byStrand.values()) {
    const slots: [number, number][][] = [[], [], [], []];
    const free = (k: number, a: number, b: number) => slots[k].every(([x0, x1]) => b < x0 || a > x1);
    const ordered = [...list].sort((a, b) => Number(b.major) - Number(a.major) || a.x - b.x);
    for (const e of ordered) {
      const w = labelText(e.project.title).length * LABEL_CH + 10;
      const a = e.x - w / 2;
      const b = e.x + w / 2;
      const pad = e.major ? 7 : 0;
      const dys = [e.r + 13 + pad, -(e.r + 7 + pad), e.r + 33 + pad, -(e.r + 27 + pad)];
      const k = [0, 1, 2, 3].find((s) => free(s, a, b));
      if (k === undefined) {
        e.label = { dx: 0, dy: dys[0], anchor: "middle", level: 3 };
        continue;
      }
      slots[k].push([a, b]);
      e.label = { dx: 0, dy: dys[k], anchor: "middle", level: e.major ? 0 : k < 2 ? 1 : 2 };
    }
  }
}

const NO_LABEL: TimelineEvent["label"] = { dx: 0, dy: 0, anchor: "middle", level: 1 };

export function timelineLayout(
  data: Dataset,
  opts: {
    order: Order;
    filters: TimelineFilters;
    /** The branch read in universe-specific order (ignored by the other orders). */
    universe?: string | null;
    collapsed?: string[];
    today: string;
  },
): TimelineLayout {
  const ix = indexOf(data);
  const { order, filters, today } = opts;
  const collapsed = new Set(opts.collapsed ?? []);
  const centre = order === "universe" ? (opts.universe ?? "earth-616") : "earth-616";
  let projects = data.projects.filter((p) => passes(data, p, filters));
  let omitted = 0;
  let basis: TimelineLayout["basis"] = order === "episodes" ? "episodes" : order === "chronological" ? "in-universe" : "release";

  // Time → x
  const undatedX: string[] = [];
  let xOf: (p: Project, date?: string | null) => number;
  const ticks: Tick[] = [];
  let width: number;
  const crossingIds = new Set<string>();

  const rankAxis = (sorted: Project[], step: number, tick: (p: Project) => string) => {
    const rank = new Map(sorted.map((p, i) => [p.id, i]));
    let last = "";
    sorted.forEach((p, i) => {
      const label = tick(p);
      if (label !== last) ticks.push({ x: 120 + i * step, label });
      last = label;
    });
    return { rank, width: 240 + sorted.length * step };
  };

  if (order === "chronological") {
    // Only the Sacred Timeline (and the TVA) has in-universe dates.
    const before = projects.length;
    projects = projects.filter((p) => p.chrono !== null && (data.canon[p.id].continuity === "mcu-sacred-timeline" || p.universe === "tva"));
    omitted = before - projects.length;
    const sorted = [...projects].sort((a, b) => a.chrono! - b.chrono! || (a.release ?? "").localeCompare(b.release ?? ""));
    const step = 74;
    const axis = rankAxis(sorted, step, (p) => {
      const y = Math.floor(p.chrono!);
      return y < 0 ? `${-y} BC` : `${y}`;
    });
    xOf = (p) => 120 + axis.rank.get(p.id)! * step;
    width = axis.width;
  } else if (order === "universe") {
    // One branch in its own sequence: in-universe order when every record has an established
    // placement, otherwise release order. Records from other branches that cross over with it sit
    // beside the record they connect to.
    const own = projects.filter((p) => p.universe === centre);
    const inUniverse = own.length > 0 && own.every((p) => p.chrono !== null);
    basis = inUniverse ? "in-universe" : "release";
    const sorted = [...own].sort((a, b) =>
      inUniverse
        ? a.chrono! - b.chrono! || (a.release ?? "").localeCompare(b.release ?? "")
        : (a.release ?? "9999").localeCompare(b.release ?? "9999"),
    );
    const step = 110;
    const axis = rankAxis(sorted, step, (p) => (inUniverse ? `${Math.floor(p.chrono!)}` : (p.release?.slice(0, 4) ?? "TBA")));
    const ownIds = new Set(own.map((p) => p.id));
    const anchorOf = new Map<string, number>();
    for (const c of data.connections) {
      const [a, b] = ownIds.has(c.from) ? [c.from, c.to] : ownIds.has(c.to) ? [c.to, c.from] : [null, null];
      if (!a || !b || ownIds.has(b)) continue;
      const r = axis.rank.get(a)!;
      anchorOf.set(b, Math.min(anchorOf.get(b) ?? Infinity, r));
    }
    projects = projects.filter((p) => ownIds.has(p.id) || anchorOf.has(p.id));
    for (const p of projects) if (!ownIds.has(p.id)) crossingIds.add(p.id);
    xOf = (p) => 120 + (ownIds.has(p.id) ? axis.rank.get(p.id)! : anchorOf.get(p.id)!) * step;
    width = axis.width;
  } else {
    const perYear = order === "episodes" ? 300 : 150;
    const dates = projects
      .map((p) => p.release)
      .concat(order === "episodes" ? data.seasons.flatMap((s) => s.episodes.map((e) => e.date)) : [])
      .filter((d): d is string => !!d);
    const y0 = Math.floor(Math.min(...dates.map(yearFraction))) - 1;
    const y1 = Math.ceil(Math.max(...dates.map(yearFraction))) + 1;
    const span = Math.max(y1 - y0, 4);
    const undatedStart = 120 + span * perYear + 80;
    xOf = (p, date = p.release) => {
      if (date) return 120 + (yearFraction(date) - y0) * perYear;
      undatedX.push(p.id);
      return undatedStart + (undatedX.length - 1) * 60;
    };
    width = undatedStart + 80;
    for (let y = y0; y <= y1; y++) ticks.push({ x: 120 + (y - y0) * perYear, label: `${y}` });
  }

  // ---- Records → x. Heights come from the lanes, which are worked out below.
  const sizeOf = (p: Project) => {
    const crossLinks = (ix.incoming.get(p.id) ?? [])
      .concat(ix.outgoing.get(p.id) ?? [])
      .filter((c) => ix.project.get(c.from)!.universe !== ix.project.get(c.to)!.universe && isOfficial(c)).length;
    const major = crossLinks >= 3 || (p.tier === "essential" && crossLinks >= 2);
    const r = major ? 17 : p.type === "movie" ? 12 : p.type === "short" ? 7 : 10;
    return { r, major };
  };
  const episodeCount = (p: Project) => {
    const eps = data.seasons.filter((s) => s.project === p.id).flatMap((s) => s.episodes);
    return eps.length ? { total: eps.length, released: eps.filter((e) => e.date && e.date <= today).length } : undefined;
  };
  const events: TimelineEvent[] = [];
  for (const p of projects) {
    const { r, major } = sizeOf(p);
    const seasons = order === "episodes" ? data.seasons.filter((s) => s.project === p.id && s.episodes.length) : [];
    if (seasons.length) {
      for (const s of seasons)
        for (const e of s.episodes) {
          if (!e.date && isOut(p)) continue;
          events.push({
            id: `${p.id}#${s.season}.${e.number}`,
            project: p,
            universe: p.universe,
            x: xOf(p, e.date),
            y: 0,
            r: 2.6,
            marker: "circle",
            upcoming: !e.date || e.date > today,
            major: false,
            episode: { season: s.season, number: e.number, title: e.title, date: e.date },
            stamp: e.date ?? "TBA",
            label: NO_LABEL,
          });
        }
      continue;
    }
    events.push({
      id: p.id,
      project: p,
      universe: p.universe,
      x: xOf(p),
      y: 0,
      r: crossingIds.has(p.id) ? Math.min(r, 10) : r,
      marker: marker(p),
      upcoming: !isOut(p),
      major: major && !crossingIds.has(p.id),
      stamp: basis === "in-universe" ? p.setting : (p.release ?? "UNDATED"),
      label: NO_LABEL,
      episodes: p.type === "series" || p.type === "animated" ? episodeCount(p) : undefined,
      crossing: crossingIds.has(p.id) || undefined,
    });
  }
  const present = [...new Set(events.map((e) => e.universe))];
  if (!present.includes(centre)) present.unshift(centre);
  const eventsOf = (u: string) => events.filter((e) => e.universe === u);
  // Keep markers on one strand from overlapping by easing them along the strand.
  const unclash = (u: string) => {
    const list = eventsOf(u)
      .filter((e) => !e.episode)
      .sort((a, b) => a.x - b.x);
    for (let i = 1; i < list.length; i++) {
      const gap = list[i - 1].r + list[i].r + 8;
      if (list[i].x - list[i - 1].x < gap) list[i].x = list[i - 1].x + gap;
    }
  };
  // True axis positions (before markers are eased apart), for deciding what comes first.
  const baseX = new Map<string, number>();
  for (const e of events) if (!baseX.has(e.project.id) || e.x < baseX.get(e.project.id)!) baseX.set(e.project.id, e.x);
  present.forEach(unclash);

  // ---- Hierarchy (from the relationship data only)
  const anchorX = new Map<string, number>();
  for (const e of events) if (!anchorX.has(e.project.id) || e.x < anchorX.get(e.project.id)!) anchorX.set(e.project.id, e.x);
  const firstX = (u: string) => Math.min(...eventsOf(u).map((e) => e.x));
  const firstBase = (u: string) => Math.min(...eventsOf(u).map((e) => baseX.get(e.project.id)!));
  const parentOf = new Map<string, { parent: string; record: string; child: string; connection: number }>();
  const depth = new Map<string, number>([[centre, 1]]);
  const queue = [centre];
  while (queue.length) {
    const P = queue.shift()!;
    for (const u of present) {
      // "Not yet placed" is a holding bucket, not a continuity: it never branches from anything.
      if (depth.has(u) || data.universes.find((x) => x.id === u)!.kind === "unassigned") continue;
      // A strand derives from P when an officially established alternate-timeline / continues /
      // sets-up relationship leads from a record on P to one on u, and P's record comes first.
      const links = data.connections
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => isOfficial(c) && DERIVES.includes(c.type as (typeof DERIVES)[number]))
        .filter(({ c }) => ix.project.get(c.from)!.universe === P && ix.project.get(c.to)!.universe === u)
        .filter(({ c }) => baseX.has(c.from) && baseX.has(c.to) && baseX.get(c.from)! <= firstBase(u) + 1)
        .sort(
          (a, b) =>
            baseX.get(a.c.to)! - baseX.get(b.c.to)! ||
            DERIVES.indexOf(a.c.type as (typeof DERIVES)[number]) - DERIVES.indexOf(b.c.type as (typeof DERIVES)[number]) ||
            baseX.get(b.c.from)! - baseX.get(a.c.from)!,
        );
      // A documented divergence in the universe's own lineage (e.g. a timeline that splits from a
      // shared history at the film where history changes) takes precedence.
      const lineage = data.universes
        .find((x) => x.id === u)!
        .lineage.find(
          (l) =>
            (l.relation === "diverges-from" || l.relation === "altered-from") &&
            l.universe === P &&
            isOfficial(l) &&
            l.at &&
            baseX.has(l.at) &&
            baseX.get(l.at)! <= firstBase(u) + 1,
        );
      if (lineage) {
        const first = eventsOf(u).sort((a, b) => a.x - b.x)[0].project.id;
        parentOf.set(u, { parent: P, record: lineage.at!, child: first, connection: -1 });
        depth.set(u, depth.get(P)! + 1);
        queue.push(u);
        continue;
      }
      if (!links.length) continue;
      const { c, i } = links[0];
      parentOf.set(u, { parent: P, record: c.from, child: c.to, connection: i });
      depth.set(u, depth.get(P)! + 1);
      queue.push(u);
    }
  }
  const kindOf = (u: string) => data.universes.find((x) => x.id === u)!.kind;
  const levelOf = (u: string): 1 | 2 | 3 =>
    u === centre ? 1 : parentOf.has(u) ? (depth.get(u)! > 2 ? 3 : 2) : kindOf(u) === "unassigned" ? 3 : 2;

  // ---- Lanes: one per universe, a constant step apart. Branches sit on their parent's side and
  // further out; the order is then improved by swapping lanes while that shortens the weighted
  // vertical distance of every relationship (fewer lanes crossed, fewer line intersections).
  const others = present.filter((u) => u !== centre);
  const weight = new Map<string, number>();
  const wkey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  for (const c of data.connections) {
    const a = ix.project.get(c.from)!.universe;
    const b = ix.project.get(c.to)!.universe;
    if (a === b || !present.includes(a) || !present.includes(b)) continue;
    const w = isOfficial(c) ? 3 : c.confidence === "strongly-supported" ? 1.5 : c.confidence === "unconfirmed" ? 1 : 0.3;
    weight.set(wkey(a, b), (weight.get(wkey(a, b)) ?? 0) + w);
  }
  for (const [u, p] of parentOf) weight.set(wkey(u, p.parent), (weight.get(wkey(u, p.parent)) ?? 0) + 6);
  const w = (a: string, b: string) => weight.get(wkey(a, b)) ?? 0;
  const seq = [...others].sort(
    (a, b) =>
      (depth.get(a) ?? 99) - (depth.get(b) ?? 99) ||
      levelOf(a) - levelOf(b) ||
      w(b, centre) - w(a, centre) ||
      firstX(a) - firstX(b) ||
      a.localeCompare(b),
  );
  const slot = new Map<string, number>([[centre, 0]]);
  const used = { [-1]: 0, [1]: 0 } as Record<number, number>;
  seq.forEach((u) => {
    const p = parentOf.get(u)?.parent;
    const side = p && p !== centre ? Math.sign(slot.get(p)!) : used[-1] <= used[1] ? -1 : 1;
    used[side]++;
    slot.set(u, side * used[side]);
  });
  // Hierarchy constraints: a branch stays on its parent's side, further out than its parent; the
  // centre's own branches sit inside every independent continuity on their side; secondary
  // (level 3) lanes sit outside the major ones.
  const inner = others.filter((u) => parentOf.get(u)?.parent === centre);
  const outer = others.filter((u) => !parentOf.has(u));
  const valid = () =>
    [...parentOf].every(([u, { parent }]) => parent === centre || (Math.sign(slot.get(u)!) === Math.sign(slot.get(parent)!) && Math.abs(slot.get(u)!) > Math.abs(slot.get(parent)!))) &&
    inner.every((u) => outer.every((v) => Math.sign(slot.get(u)!) !== Math.sign(slot.get(v)!) || Math.abs(slot.get(u)!) < Math.abs(slot.get(v)!))) &&
    others.every((u) => levelOf(u) !== 3 || others.every((v) => levelOf(v) !== 2 || Math.sign(slot.get(u)!) !== Math.sign(slot.get(v)!) || Math.abs(slot.get(u)!) > Math.abs(slot.get(v)!)));
  const cost = () => {
    let t = 0;
    for (const [k, v] of weight) {
      const [a, b] = k.split("|");
      t += v * Math.abs(slot.get(a)! - slot.get(b)!);
    }
    return t;
  };
  let best = cost();
  for (let pass = 0; pass < 40; pass++) {
    let improved = false;
    for (let i = 0; i < seq.length; i++)
      for (let j = i + 1; j < seq.length; j++) {
        const [a, b] = [seq[i], seq[j]];
        const sa = slot.get(a)!;
        const sb = slot.get(b)!;
        slot.set(a, sb);
        slot.set(b, sa);
        const c = valid() ? cost() : Infinity;
        if (c < best - 1e-9) {
          best = c;
          improved = true;
        } else {
          slot.set(a, sa);
          slot.set(b, sb);
        }
      }
    if (!improved) break;
  }
  const laneOf = new Map(present.map((u) => [u, slot.get(u)! * LANE_STEP]));

  // ---- Branch points: a derived strand leaves its parent at the record it derives from and eases
  // into its own lane. Its first records sit beyond the bend so they never sit on the parent.
  const splits = new Map<string, NonNullable<Lane["split"]>>();
  for (const u of seq) {
    const link = parentOf.get(u);
    if (!link) continue;
    const parentLane = laneOf.get(link.parent)!;
    const sx = anchorX.get(link.record)!;
    const dy = Math.abs(laneOf.get(u)! - parentLane);
    const length = Math.min(Math.max(dy * 1.3, 120), 260);
    // The bend runs up to the branch's first record (at least 70 units, at most `length`).
    const len = Math.min(length, Math.max(firstX(u) - sx, 70));
    for (const e of eventsOf(u)) if (e.x < sx + len) e.x = sx + len;
    unclash(u);
    splits.set(u, { x: sx, y: parentLane, record: link.record, title: ix.project.get(link.record)!.title, length: len });
  }
  for (const e of events) anchorX.set(e.project.id, Math.min(anchorX.get(e.project.id) ?? Infinity, e.x));
  placeLabels(events);
  width = Math.max(width, ...events.map((e) => e.x + 160));

  // ---- Strands
  const strands: Lane[] = present.map((u) => {
    const def = data.universes.find((x) => x.id === u)!;
    const main = u === centre;
    const lane = laneOf.get(u)!;
    const split = splits.get(u);
    const evs = eventsOf(u);
    const xs = evs.map((e) => e.x);
    const x0 = main ? 40 : split ? split.x : Math.max(40, Math.min(...xs) - 70);
    const x1 = main ? width - 40 : Math.max(...xs) + 70;
    const shape = { lane, split };
    for (const e of evs) e.y = strandY(shape, e.x);
    const pts: [number, number][] = [];
    if (split) for (let k = 0; k <= 10; k++) pts.push([split.x + (split.length * k) / 10, strandY(shape, split.x + (split.length * k) / 10)]);
    else pts.push([x0, lane]);
    pts.push([x1, lane]);
    const level = levelOf(u);
    const projectIds = new Set(evs.map((e) => e.project.id));
    return {
      universe: u,
      name: def.name,
      code: universeCode(def),
      color: colorOf(data, u),
      lane,
      path: split ? smooth(pts.slice(0, -1)) + ` L${x1.toFixed(1)},${lane.toFixed(1)}` : `M${x0.toFixed(1)},${lane.toFixed(1)} L${x1.toFixed(1)},${lane.toFixed(1)}`,
      x0,
      x1,
      official: main || !!split,
      main,
      level,
      origin: main ? "centre" : split ? "split" : "independent",
      parent: parentOf.get(u)?.parent ?? null,
      split,
      originLabel: main
        ? ""
        : split
          ? `Branches from ${split.title}`
          : def.kind === "legacy"
            ? "Separate continuity · no recorded branch point"
            : def.kind === "unassigned"
              ? "Not yet placed in a continuity"
              : "Branch point not established",
      events: collapsed.has(u) ? [] : evs,
      officialJunctions: 0,
      inferredJunctions: 0,
      officiallyPlaced: [...projectIds].filter((id) => isOfficial(data.canon[id])).length,
      total: projectIds.size,
    };
  });
  const strandOf = new Map(strands.map((s) => [s.universe, s]));

  // ---- Junctions. The relationship a branch derives from is drawn by the branch itself; every
  // other crossing is routed: along the gutter beside the earlier record's lane, down a channel
  // clear of the markers on the lanes it passes, and into the later record.
  const anchor = new Map<string, TimelineEvent>();
  for (const e of events) if (!collapsed.has(e.universe) && (!anchor.has(e.project.id) || e.x < anchor.get(e.project.id)!.x)) anchor.set(e.project.id, e);
  const splitConnections = new Set([...parentOf.values()].map((p) => p.connection));
  const junctions: Junction[] = [];
  data.connections.forEach((c, i) => {
    const a = anchor.get(c.from);
    const b = anchor.get(c.to);
    if (!a || !b || a.universe === b.universe) return;
    const official = isOfficial(c);
    let path: string;
    let trail: string | undefined;
    let dormant: string | undefined;
    let role: Junction["role"] = "crossing";
    if (splitConnections.has(i) && strandOf.get(b.universe)?.split?.record === c.from) {
      role = "split";
      const s = strandOf.get(b.universe)!;
      const pts: [number, number][] = [];
      for (let x = a.x; x < b.x; x += Math.max((b.x - a.x) / 16, 6)) pts.push([x, strandY(s, x)]);
      pts.push([b.x, b.y]);
      path = smooth(pts);
    } else {
      // The thread runs along the earlier record's own lane (continuing past the lane's last record
      // as a dormant thread if need be) and bends into the later record. The bend is moved earlier
      // until it clears the markers on any lane it passes.
      const [P, Q] = a.x <= b.x ? [a, b] : [b, a];
      const sp = strandOf.get(P.universe)!;
      const lp = sp.lane;
      const dy = Q.y - lp;
      const between = strands.filter((s) => s !== sp && s.universe !== Q.universe && (s.lane - lp) * Math.sign(dy) > 0 && (Q.y - s.lane) * Math.sign(dy) > 0);
      const bendY = (t: number) => lp + dy * (t * t * (3 - 2 * t));
      const clear = (x0: number, len: number) => {
        for (let t = 0; t <= 1; t += 0.005) {
          const x = x0 + len * t;
          const y = bendY(t);
          if (between.some((s) => Math.abs(s.lane - y) < 30 && s.events.some((e) => Math.hypot(e.x - x, e.y - y) < e.r + 5))) return false;
        }
        return true;
      };
      // Preferred bend length, then the nearest longer or shorter one that passes cleanly.
      const base = Math.min(Math.max(Math.abs(dy) * 1.5, 140), 560);
      const tries = [0, ...Array.from({ length: 70 }, (_, k) => (k % 2 ? -1 : 1) * Math.ceil((k + 1) / 2) * 7)].map((d) => base + d).filter((l) => l >= 90);
      const len = tries.find((l) => clear(Q.x - l, l)) ?? base;
      const start = Q.x - len;
      const bend: [number, number][] = [];
      for (let k = 0; k <= 12; k++) bend.push([start + (len * k) / 12, bendY(k / 12)]);
      const curve = smooth(bend).replace(/^M[^C]+/, "");
      const f = (n: number) => n.toFixed(1);
      // Visible thread: from where it leaves the lane's active stretch (or the record, if later).
      const from = Math.min(Math.max(P.x, sp.x1), start);
      path = `M${f(start)},${f(lp)} ${curve}`;
      trail = `M${f(P.x)},${f(P.y)} L${f(start)},${f(lp)} ${curve}`;
      if (from < start - 1) dormant = `M${f(from)},${f(lp)} L${f(start)},${f(lp)}`;
    }
    junctions.push({ id: `j${i}`, from: a.id, to: b.id, path, trail: trail ?? path, dormant, source: a.x <= b.x ? a.universe : b.universe, confidence: c.confidence, official, type: c.type, note: c.note, role });
    for (const s of strands)
      if (s.universe === a.universe || s.universe === b.universe) {
        if (official) s.officialJunctions++;
        else s.inferredJunctions++;
        if (official && (a.universe === centre || b.universe === centre)) s.official = true;
      }
  });

  const lanes = strands.map((s) => s.lane);
  return {
    strands,
    junctions,
    ticks,
    width,
    top: Math.min(-LANE_STEP, ...lanes) - LANE_STEP,
    bottom: Math.max(LANE_STEP, ...lanes) + LANE_STEP,
    laneStep: LANE_STEP,
    omitted,
    centre,
    basis,
  };
}

/** In-universe chronology rank, and release rank, for readouts. */
export function positions(data: Dataset) {
  const chrono = data.projects
    .filter((p) => p.chrono !== null && data.canon[p.id].continuity === "mcu-sacred-timeline")
    .sort((a, b) => a.chrono! - b.chrono!);
  const release = data.projects.filter((p) => p.release).sort((a, b) => a.release!.localeCompare(b.release!));
  return {
    chrono: new Map(chrono.map((p, i) => [p.id, { n: i + 1, of: chrono.length }])),
    release: new Map(release.map((p, i) => [p.id, { n: i + 1, of: release.length }])),
  };
}

