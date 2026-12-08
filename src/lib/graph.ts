import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";
import { indexOf, year } from "./derive";
import { REGION_ANGLE, UNIVERSE_REGION, type OrbitLevel } from "./graph-regions";
import {
  isOfficial,
  isOut,
  type Confidence,
  type ConnectionType,
  type Continuity,
  type Dataset,
  type LineageRelation,
  type Project,
  type ProjectStatus,
  type ProjectType,
  type UniverseDef,
} from "./schema";

/**
 * Turns the dataset into a multiverse map: every universe becomes a circular "galaxy" holding
 * its projects in story order, and galaxies are arranged around the Sacred Timeline, pulled
 * together by the connections that cross between them. Universes grouped into a franchise are laid
 * out together from their documented lineage (shared history, divergence, related realities).
 * Pure and deterministic, so it is unit-tested and independent of the renderer.
 */

/**
 * franchise: the frame around a franchise grouping (not a universe). junction: a divergence point
 * between timelines. caption: a text marker inside a galaxy (the "unplaced" arc).
 */
export type NodeKind = "project" | "cluster" | "character" | "galaxy" | "franchise" | "junction" | "caption" | "orbit";

/**
 * galaxy: universes arranged in regions and orbits around the Sacred Timeline (default).
 * relationship: universes pulled together by their cross-universe connections.
 */
export type GraphLayout = "galaxy" | "relationship";
/** Visual weight of a project node. */
export type Prominence = "hub" | "film" | "series" | "minor";

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  universe: string;
  /** Project or character id behind the node. */
  ref?: string;
  type?: ProjectType;
  continuity?: Continuity;
  confidence?: Confidence;
  status?: ProjectStatus;
  /** Not yet released (any pre-release or cancelled status). */
  upcoming?: boolean;
  /** Canon status not established. */
  uncertain?: boolean;
  prominence?: Prominence;
  year?: number | null;
  /** Projects folded into a cluster node, or held by a galaxy. */
  count?: number;
  degree: number;
  /** Diameter in model units. */
  size: number;
  x: number;
  y: number;
  /** No in-universe year, stated setting or release date: placed on the galaxy's unplaced arc. */
  unplaced?: boolean;
  /** For junction nodes: a divergence between timelines, or a crossover where universes meet. */
  junction?: "divergence" | "crossover";
  /** Franchise frames are rectangles fitted to their formation (width and height in model units). */
  box?: { w: number; h: number };
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  /** "lineage": a documented relationship between universes (divergence, part of, altered from). */
  type: ConnectionType | "appears" | "bridge" | "lineage";
  relation?: LineageRelation;
  confidence: Confidence;
  note: string;
  /** Endpoints sit in different universes. */
  cross: boolean;
  /** Indices into `data.connections` that this edge stands for. */
  links: number[];
  /** For bridges: the two universes joined. */
  universes?: [string, string];
}

/**
 * Canon status genuinely unsettled: projects whose universe is not established, and Marvel
 * Television's tie-ins whose place in the MCU Marvel has never confirmed. (Separate continuities
 * such as the Fox films are not "uncertain": they are simply not the MCU.)
 */
export const isCanonUncertain = (data: Dataset, projectId: string) =>
  data.canon[projectId].continuity === "canon-unclear" || data.canon[projectId].continuity === "marvel-tv-legacy";

/** Universe-to-universe relationships: how they are drawn and named. */
export const LINEAGE_STYLE: Record<LineageRelation, { color: string; label: string; dash: number[] | null }> = {
  "diverges-from": { color: "#fb923c", label: "Timeline divergence", dash: null },
  "part-of": { color: "#e4e4e7", label: "Part of the same universe", dash: [10, 6] },
  "altered-from": { color: "#f472b6", label: "Alternate / altered timeline", dash: [4, 6] },
  crossover: { color: "#a78bfa", label: "Multiverse crossover (universes stay separate)", dash: null },
  related: { color: "#94a3b8", label: "Related continuity", dash: [2, 6] },
};

export const clusterId = (universe: string) => `cluster:${universe}`;
export const characterNodeId = (id: string) => `character:${id}`;
export const galaxyId = (universe: string) => `galaxy:${universe}`;

/** Universes that start folded into a single node. All open by default: each is its own galaxy. */
export const DEFAULT_COLLAPSED: string[] = [];

export const NODE_SIZE: Record<Prominence | "cluster" | "character", number> = {
  hub: 80,
  film: 56,
  series: 46,
  minor: 38,
  cluster: 92,
  character: 30,
};

type Sim = SimulationNodeDatum & { id: string; r: number };

/**
 * Where a project sits in its universe's story: the in-universe year when the Sacred Timeline
 * chronology has one, else a year stated in its setting ("1962", "1973 and 2023"), else its
 * release year for settings like "Near future". Null when none is known ("Not stated", undated):
 * such projects are drawn on a marked unplaced arc rather than given an invented date.
 */
export function storyYear(p: Project): number | null {
  if (p.chrono !== null) return p.chrono;
  const stated = p.setting.match(/\b(1[0-9]{3}|2[01][0-9]{2})\b/);
  if (stated) return Number(stated[1]);
  if (/not stated|unknown|unspecified|undisclosed|not revealed/i.test(p.setting)) return null;
  if (!p.release) return null;
  const [y, m, d] = p.release.split("-").map(Number);
  return y + ((m - 1) * 30.4 + d) / 365;
}

/**
 * Lays out one universe's members around (0, 0) and returns the galaxy radius. Projects follow a
 * spiral in story order, earliest at the centre, each turn one node-width further out, so position
 * reads as chronology and no project is pulled to the middle by its number of connections.
 * Unplaced projects sit on an arc below the spiral with a caption. Character nodes (optional) are
 * then settled around the projects they appear in.
 */
function packUniverse(
  members: GraphNode[],
  links: { source: string; target: string }[],
  keyOf: (id: string) => number | null,
): { radius: number; caption: { x: number; y: number } | null } {
  if (members.length === 1) {
    members[0].x = 0;
    members[0].y = 0;
    return { radius: members[0].size / 2 + 64, caption: null };
  }
  const fixed = members.filter((m) => m.kind === "project" || m.kind === "cluster");
  const loose = members.filter((m) => !fixed.includes(m));
  const placed = fixed
    .filter((m) => m.kind === "cluster" || keyOf(m.id) !== null)
    .sort((a, b) => (keyOf(a.id) ?? -Infinity) - (keyOf(b.id) ?? -Infinity) || a.label.localeCompare(b.label));
  const unplaced = fixed.filter((m) => !placed.includes(m)).sort((a, b) => a.label.localeCompare(b.label));
  // Room between posters for their two-line titles, and a full node-width between spiral turns.
  const gap = 30;
  const maxSize = Math.max(40, ...fixed.map((m) => m.size));
  const k = (maxSize + gap + 18) / (Math.PI * 2);
  // Walk outward along the spiral until the node clears every node already placed.
  let theta = 0;
  const done: GraphNode[] = [];
  const point = (t: number) => ({ x: k * t * Math.cos(t - Math.PI / 2), y: k * t * Math.sin(t - Math.PI / 2) });
  for (const n of placed) {
    if (done.length) {
      for (;;) {
        theta += 0.02;
        const p = point(theta);
        if (done.every((m) => Math.hypot(m.x - p.x, m.y - p.y) >= m.size / 2 + n.size / 2 + gap)) break;
      }
    }
    const p = point(theta);
    n.x = p.x;
    n.y = p.y;
    done.push(n);
  }
  let radius = Math.max(0, ...placed.map((m) => Math.hypot(m.x, m.y) + m.size / 2));
  let caption: { x: number; y: number } | null = null;
  if (unplaced.length) {
    const width = unplaced.reduce((s, m) => s + m.size, 0) + gap * (unplaced.length - 1);
    const rowY = radius + 40 + Math.max(...unplaced.map((m) => m.size)) / 2;
    let x = -width / 2;
    for (const m of unplaced) {
      m.x = x + m.size / 2;
      m.y = rowY;
      m.unplaced = true;
      x += m.size + gap;
    }
    caption = { x: 0, y: rowY - Math.max(...unplaced.map((m) => m.size)) / 2 - 16 };
    radius = Math.max(radius, ...unplaced.map((m) => Math.hypot(m.x, m.y) + m.size / 2));
  }
  if (loose.length) {
    // Each character starts at the centre of the projects it appears in (the simulation then only
    // has to separate them), so a short run is enough.
    const ids = new Set(members.map((m) => m.id));
    const inner = links.filter((l) => ids.has(l.source) && ids.has(l.target)).map((l) => ({ ...l }));
    const byId = new Map(members.map((m) => [m.id, m]));
    const start = (m: GraphNode) => {
      const ps = inner.filter((l) => l.source === m.id || l.target === m.id).map((l) => byId.get(l.source === m.id ? l.target : l.source)!).filter((o) => fixed.includes(o));
      if (!ps.length) return { x: 0, y: 0 };
      const h = (m.id.length * 37) % 360;
      return { x: ps.reduce((s, o) => s + o.x, 0) / ps.length + Math.cos(h) * 20, y: ps.reduce((s, o) => s + o.y, 0) / ps.length + Math.sin(h) * 20 };
    };
    const sims: Sim[] = members.map((m) => ({ id: m.id, r: m.size / 2, ...(fixed.includes(m) ? { fx: m.x, fy: m.y, x: m.x, y: m.y } : start(m)) }));
    const sim = forceSimulation(sims)
      .force("charge", forceManyBody<Sim>().strength(-40))
      .force("link", forceLink<Sim, { source: string; target: string }>(inner).id((d) => d.id).distance(70).strength(0.3))
      .force("collide", forceCollide<Sim>().radius((d) => d.r + 14).iterations(3))
      .force("x", forceX<Sim>(0).strength(0.05))
      .force("y", forceY<Sim>(0).strength(0.05))
      .stop();
    for (let i = 0; i < 90; i++) sim.tick();
    // Then separation only, until no character overlaps a project or another character.
    sim.force("link", null).force("charge", null).force("x", null).force("y", null);
    const overlapping = () =>
      sims.some((a, i) => sims.some((b, j) => j > i && !(a.fx !== undefined && b.fx !== undefined) && Math.hypot(a.x! - b.x!, a.y! - b.y!) < a.r + b.r));
    for (let i = 0; i < 200 && overlapping(); i += 10) for (let k = 0; k < 10; k++) sim.tick();
    sims.forEach((s, i) => {
      members[i].x = s.x!;
      members[i].y = s.y!;
    });
    radius = Math.max(radius, ...members.map((m) => Math.hypot(m.x, m.y) + m.size / 2));
  }
  return { radius: radius + 56, caption };
}

/**
 * Relative positions for the universes of one franchise grouping, from their lineage: the shared
 * history at the top, a junction below it where the timelines diverge, the diverging timelines side
 * by side, and realities that are part of or altered from a timeline beneath it. Returns the
 * offsets (centred on the group) and the junctions.
 */
function franchiseFormation(
  ids: string[],
  defs: Map<string, UniverseDef>,
  radius: Map<string, number>,
): {
  at: Map<string, { x: number; y: number }>;
  junctions: { shared: string; at?: string; year?: number; x: number; y: number; children: string[] }[];
  box: { w: number; h: number };
} {
  const at = new Map<string, { x: number; y: number }>();
  const r = (u: string) => radius.get(u)!;
  const shared = ids.find((u) => defs.get(u)!.role === "shared-history");
  const diverging = ids.filter((u) => defs.get(u)!.lineage.some((l) => l.relation === "diverges-from" && l.universe === shared));
  const dependents = ids.filter(
    (u) => !diverging.includes(u) && u !== shared && defs.get(u)!.lineage.some((l) => (l.relation === "part-of" || l.relation === "altered-from") && ids.includes(l.universe)),
  );
  const rest = ids.filter((u) => u !== shared && !diverging.includes(u) && !dependents.includes(u));
  const junctions: { shared: string; at?: string; year?: number; x: number; y: number; children: string[] }[] = [];
  let y = 0;
  const row = (list: string[], top: number) => {
    const h = Math.max(...list.map(r));
    const width = list.reduce((s, u) => s + r(u) * 2, 0) + 110 * (list.length - 1);
    let x = -width / 2;
    for (const u of list) {
      at.set(u, { x: x + r(u), y: top + h });
      x += r(u) * 2 + 110;
    }
    return top + h * 2;
  };
  if (shared) {
    at.set(shared, { x: 0, y: r(shared) });
    y = r(shared) * 2;
  }
  if (diverging.length) {
    if (shared) {
      const l = defs.get(diverging[0])!.lineage.find((x) => x.relation === "diverges-from")!;
      junctions.push({ shared, at: l.at, year: l.year, x: 0, y: y + 80, children: diverging });
      y += 160;
    }
    y = row(diverging, y);
  }
  // Each dependent sits below the timeline it belongs to.
  const byParent = new Map<string, string[]>();
  for (const u of dependents) {
    const parent = defs.get(u)!.lineage.find((l) => (l.relation === "part-of" || l.relation === "altered-from") && ids.includes(l.universe))!.universe;
    byParent.set(parent, [...(byParent.get(parent) ?? []), u]);
  }
  let bottom = y;
  for (const [parent, list] of byParent) {
    const p = at.get(parent) ?? { x: 0, y };
    const top = p.y + (radius.get(parent) ?? 0) + 70;
    const width = list.reduce((s, u) => s + r(u) * 2, 0) + 140 * (list.length - 1);
    let x = p.x - width / 2;
    for (const u of list) {
      at.set(u, { x: x + r(u), y: top + r(u) });
      bottom = Math.max(bottom, top + r(u) * 2);
      x += r(u) * 2 + 140;
    }
  }
  if (rest.length) row(rest, bottom + 90);
  // Centre the formation on its bounding box.
  const xs = [...at].flatMap(([u, p]) => [p.x - r(u), p.x + r(u)]);
  const ys = [...at].flatMap(([u, p]) => [p.y - r(u), p.y + r(u)]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  for (const p of at.values()) {
    p.x -= cx;
    p.y -= cy;
  }
  for (const j of junctions) {
    j.x -= cx;
    j.y -= cy;
  }
  return { at, junctions, box: { w: Math.max(...xs) - Math.min(...xs) + 120, h: Math.max(...ys) - Math.min(...ys) + 120 } };
}


/**
 * Galaxy view: the anchor (the Sacred Timeline) at the centre; every other body (a universe or a
 * franchise grouping) placed in its preferred region (graph-regions.ts) on the orbit for its level,
 * then moved outward or sideways within the region until it clears every body already placed by
 * at least a minimum gap. Related bodies may sit closer than unrelated ones. Deterministic: no
 * simulation, the same data always gives the same map.
 */
/**
 * Screen shape the galaxy arrangement is built for. "tall" (portrait phones and tablets) searches
 * outward along a vertical ellipse instead of a circle, so the universes stack into the tall screen
 * rather than being shrunk to fit its width. Spacing is always checked with real distances, so the
 * shape never lets two universes overlap.
 */
export type LayoutShape = "wide" | "tall";
/** localStorage key for the saved map viewport (zoom and pan), restored on the next visit. */
export const MAP_VIEW_KEY = "mcu-explorer:map-view";
const SHAPE_STRETCH: Record<LayoutShape, { sx: number; sy: number }> = { wide: { sx: 1, sy: 1 }, tall: { sx: 0.62, sy: 1.5 } };

function galaxyArrangement(
  anchor: string,
  bodies: string[],
  bodyRadius: (b: string) => number,
  pairCount: Map<string, number>,
  defs: Map<string, UniverseDef>,
  shape: LayoutShape = "wide",
): { centres: Map<string, { x: number; y: number }>; orbits: { rx: number; ry: number }[] } {
  const { sx, sy } = SHAPE_STRETCH[shape];
  const weight = (a: string, b: string) => pairCount.get([a, b].sort().join("|")) ?? 0;
  const placed = new Map<string, { x: number; y: number; r: number }>([[anchor, { x: 0, y: 0, r: bodyRadius(anchor) }]]);
  const levelOf = (b: string): OrbitLevel => UNIVERSE_REGION[b]?.level ?? (defs.get(b)?.kind === "branch" ? 3 : 4);
  // Unlisted bodies face the bodies they connect to (or the bottom when they connect to none).
  const angleOf = (b: string) => {
    const pref = UNIVERSE_REGION[b];
    if (pref) return (REGION_ANGLE[pref.region] * Math.PI) / 180;
    let x = 0;
    let y = 0;
    for (const [o, p] of placed)
      if (o !== anchor && weight(o, b)) {
        x += p.x * weight(o, b);
        y += p.y * weight(o, b);
      }
    return x || y ? Math.atan2(y, x) : Math.PI / 2;
  };
  const order = bodies
    .filter((b) => b !== anchor)
    .sort((a, b) => levelOf(a) - levelOf(b) || weight(b, anchor) - weight(a, anchor) || bodies.indexOf(a) - bodies.indexOf(b));
  const R0 = bodyRadius(anchor);
  const distances = new Map<OrbitLevel, number[]>();
  for (const b of order) {
    const r = bodyRadius(b);
    const level = levelOf(b);
    const a0 = angleOf(b);
    const base = R0 + 340 + r + (level - 2) * 300;
    const clear = (x: number, y: number) =>
      [...placed].every(([o, p]) => Math.hypot(p.x - x, p.y - y) >= p.r + r + (o === anchor ? 340 : weight(o, b) ? 200 : 280));
    let spot: { x: number; y: number } | null = null;
    // Stay in the region (within ±36°), moving outward in steps, before widening the search.
    for (let spread = 36; !spot && spread <= 180; spread += 36)
      for (let d = base; !spot && d < base + 3000; d += 70)
        for (let k = 0; k <= spread / 6 && !spot; k++)
          for (const sgn of k ? [1, -1] : [1]) {
            const a = a0 + ((sgn * k * 6) * Math.PI) / 180;
            const x = Math.cos(a) * d * sx;
            const y = Math.sin(a) * d * sy;
            if (clear(x, y)) {
              spot = { x, y };
              break;
            }
          }
    spot ??= { x: Math.cos(a0) * (base + 3000) * sx, y: Math.sin(a0) * (base + 3000) * sy };
    placed.set(b, { ...spot, r });
    // Distance in the stretched frame, so an orbit ring is an ellipse of the same shape.
    distances.set(level, [...(distances.get(level) ?? []), Math.hypot(spot.x / sx, spot.y / sy)]);
  }
  const orbits = [...distances.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, ds]) => ds.reduce((s, d) => s + d, 0) / ds.length)
    .map((d) => ({ rx: d * sx, ry: d * sy }));
  return { centres: new Map([...placed].map(([b, p]) => [b, { x: p.x, y: p.y }])), orbits };
}

/**
 * Relationship view: bodies start on a ring and are pulled towards the bodies they connect to, then
 * pushed apart until none overlap (a fixed number of simulation steps, so still deterministic).
 */
function relationshipArrangement(
  anchor: string,
  bodies: string[],
  bodyRadius: (b: string) => number,
  pairCount: Map<string, number>,
): Map<string, { x: number; y: number }> {
  const ringStart = bodyRadius(anchor) + 260;
  const others = bodies.filter((u) => u !== anchor);
  const gal: (Sim & { u: string })[] = bodies.map((u) => {
    const i = others.indexOf(u);
    const a = (i / Math.max(others.length, 1)) * Math.PI * 2 - Math.PI / 2;
    return u === anchor
      ? { id: u, u, r: bodyRadius(u), x: 0, y: 0, fx: 0, fy: 0 }
      : { id: u, u, r: bodyRadius(u), x: Math.cos(a) * (ringStart + bodyRadius(u)), y: Math.sin(a) * (ringStart + bodyRadius(u)) };
  });
  const galLinks = [...pairCount.entries()]
    .map(([key, count]) => {
      const [source, target] = key.split("|");
      return { source, target, count };
    })
    .filter((l) => bodies.includes(l.source) && bodies.includes(l.target));
  const sim = forceSimulation(gal)
    .force(
      "link",
      forceLink<Sim & { u: string }, (typeof galLinks)[number]>(galLinks.map((l) => ({ ...l })))
        .id((d) => d.id)
        // By the time distances are read, d3 has replaced the id strings with the nodes themselves.
        .distance((l) => (l.source as unknown as Sim).r + (l.target as unknown as Sim).r + 160)
        .strength((l) => Math.min(0.08 + l.count * 0.03, 0.4)),
    )
    .force("collide", forceCollide<Sim>().radius((d) => d.r + 90).iterations(4))
    .force("x", forceX<Sim>(0).strength(0.03))
    .force("y", forceY<Sim>(0).strength(0.03))
    .stop();
  for (let i = 0; i < 400; i++) sim.tick();
  // A final pass of pure separation, so no two galaxies overlap.
  sim.force("link", null).force("x", null).force("y", null);
  for (let i = 0; i < 80; i++) sim.tick();
  return new Map(gal.map((g) => [g.u, { x: g.x!, y: g.y! }]));
}

export function buildGraph(
  data: Dataset,
  opts: { collapsed: string[]; showCharacters: boolean; layout?: GraphLayout; shape?: LayoutShape },
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const ix = indexOf(data);
  const collapsed = new Set(opts.collapsed);
  const universeOf = (projectId: string) => ix.project.get(projectId)!.universe;
  const nodeOf = (projectId: string) => {
    const u = universeOf(projectId);
    return collapsed.has(u) ? clusterId(u) : projectId;
  };
  const uniName = new Map(data.universes.map((u) => [u.id, u.name]));

  // Connections per project, and how many of them leave the project's universe.
  const degreeAll = new Map<string, number>();
  const crossAll = new Map<string, number>();
  for (const c of data.connections) {
    const cross = universeOf(c.from) !== universeOf(c.to);
    for (const id of [c.from, c.to]) {
      degreeAll.set(id, (degreeAll.get(id) ?? 0) + 1);
      if (cross) crossAll.set(id, (crossAll.get(id) ?? 0) + 1);
    }
  }

  const nodes = new Map<string, GraphNode>();
  for (const p of data.projects) {
    if (collapsed.has(p.universe)) {
      const id = clusterId(p.universe);
      const cur = nodes.get(id);
      if (cur) cur.count = (cur.count ?? 0) + 1;
      else
        nodes.set(id, {
          id,
          kind: "cluster",
          label: uniName.get(p.universe)!,
          universe: p.universe,
          count: 1,
          degree: 0,
          size: NODE_SIZE.cluster,
          x: 0,
          y: 0,
        });
      continue;
    }
    const major = (degreeAll.get(p.id) ?? 0) >= 10 || ((crossAll.get(p.id) ?? 0) >= 2 && p.tier === "essential");
    const prominence: Prominence = major
      ? "hub"
      : p.type === "movie"
        ? "film"
        : p.type === "short"
          ? "minor"
          : "series";
    nodes.set(p.id, {
      id: p.id,
      kind: "project",
      ref: p.id,
      label: p.title,
      universe: p.universe,
      type: p.type,
      continuity: data.canon[p.id].continuity,
      confidence: data.canon[p.id].confidence,
      status: p.status,
      upcoming: !isOut(p),
      uncertain: isCanonUncertain(data, p.id),
      prominence,
      year: year(p),
      degree: 0,
      size: NODE_SIZE[prominence],
      x: 0,
      y: 0,
    });
  }

  const edges = new Map<string, GraphEdge>();
  data.connections.forEach((c, i) => {
    const source = nodeOf(c.from);
    const target = nodeOf(c.to);
    if (source === target) return;
    const id = `${source}>${target}>${c.type}`;
    const existing = edges.get(id);
    if (existing) {
      existing.links.push(i);
      return;
    }
    edges.set(id, {
      id,
      source,
      target,
      type: c.type,
      confidence: c.confidence,
      note: c.note,
      cross: universeOf(c.from) !== universeOf(c.to),
      links: [i],
    });
  });

  if (opts.showCharacters) {
    for (const ch of data.characters) {
      const id = characterNodeId(ch.id);
      nodes.set(id, {
        id,
        kind: "character",
        ref: ch.id,
        label: ch.name,
        universe: ch.universe,
        degree: 0,
        size: NODE_SIZE.character,
        x: 0,
        y: 0,
      });
      for (const t of new Set(ch.appearances.map(nodeOf)))
        edges.set(`${id}>${t}`, {
          id: `${id}>${t}`,
          source: id,
          target: t,
          type: "appears",
          confidence: "officially-confirmed",
          note: `${ch.name} appears`,
          cross: nodes.get(t)!.universe !== ch.universe,
          links: [],
        });
    }
  }

  for (const e of edges.values()) {
    if (e.type === "appears") continue;
    nodes.get(e.source)!.degree++;
    nodes.get(e.target)!.degree++;
  }

  // ---- Stage 1: pack each universe into its own circle.
  const members = new Map<string, GraphNode[]>();
  for (const n of nodes.values()) {
    const list = members.get(n.universe);
    if (list) list.push(n);
    else members.set(n.universe, [n]);
  }
  const allLinks = [...edges.values()].map((e) => ({ source: e.source, target: e.target }));
  const radius = new Map<string, number>();
  const captions = new Map<string, { x: number; y: number }>();
  const story = new Map(data.projects.map((p) => [p.id, storyYear(p)]));
  for (const [u, list] of members) {
    const packed = packUniverse(list, allLinks, (id) => story.get(id) ?? null);
    radius.set(u, packed.radius);
    if (packed.caption) captions.set(u, packed.caption);
  }
  // Universes in a franchise grouping that hold no projects by design (an alternate reality known
  // only from another film) still get a small, empty boundary so the relationship can be drawn.
  const defs = new Map(data.universes.map((u) => [u.id, u]));
  const hasProjects = new Set(data.projects.map((p) => p.universe));
  for (const u of data.universes)
    if (u.group && u.role !== "franchise" && !hasProjects.has(u.id) && !members.has(u.id)) {
      members.set(u.id, []);
      radius.set(u.id, 70);
    }

  // ---- Stage 2: arrange the galaxies. The Sacred Timeline is pinned at the centre; the rest
  // start on a ring in data order and are drawn towards the universes they connect to.
  const order = data.universes.map((u) => u.id).filter((u) => members.has(u));
  // A franchise grouping is one body in the arrangement: its members keep their formation.
  const groupOf = (u: string) => defs.get(u)?.group ?? null;
  const formations = new Map<string, ReturnType<typeof franchiseFormation> & { radius: number }>();
  for (const g of new Set(order.map(groupOf).filter((g): g is string => !!g))) {
    const ids = order.filter((u) => groupOf(u) === g);
    const f = franchiseFormation(ids, defs, radius);
    const r = Math.max(...ids.map((u) => Math.hypot(f.at.get(u)!.x, f.at.get(u)!.y) + radius.get(u)!)) + 70;
    formations.set(g, { ...f, radius: r });
  }
  const body = (u: string) => groupOf(u) ?? u;
  const bodies = [...new Set(order.map(body))];
  const bodyRadius = (b: string) => formations.get(b)?.radius ?? radius.get(b)!;
  const anchor = bodies.includes("earth-616") ? "earth-616" : bodies[0];
  const pairCount = new Map<string, number>();
  data.connections.forEach((c) => {
    const a = body(universeOf(c.from));
    const b = body(universeOf(c.to));
    if (a === b) return;
    const key = [a, b].sort().join("|");
    pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
  });
  const placedBodies =
    (opts.layout ?? "galaxy") === "galaxy"
      ? galaxyArrangement(anchor, bodies, bodyRadius, pairCount, defs, opts.shape)
      : { centres: relationshipArrangement(anchor, bodies, bodyRadius, pairCount), orbits: [] };
  const gal = [...placedBodies.centres].map(([u, p]) => ({ u, x: p.x, y: p.y }));
  const bodyCentre = new Map(gal.map((g) => [g.u, { x: g.x, y: g.y }]));
  const centre = new Map(
    order.map((u) => {
      const b = bodyCentre.get(body(u))!;
      const off = formations.get(body(u))?.at.get(u) ?? { x: 0, y: 0 };
      return [u, { x: b.x + off.x, y: b.y + off.y }];
    }),
  );
  for (const n of nodes.values()) {
    const c = centre.get(n.universe)!;
    n.x += c.x;
    n.y += c.y;
  }

  // ---- Galaxy boundaries (open universes only). The renderer draws their name tags.
  for (const u of order) {
    if (collapsed.has(u)) continue;
    const c = centre.get(u)!;
    const r = radius.get(u)!;
    const count = members.get(u)!.filter((n) => n.kind === "project").length;
    const cap = captions.get(u);
    if (cap)
      nodes.set(`caption:${u}`, {
        id: `caption:${u}`,
        kind: "caption",
        label: "Unplaced · setting not stated",
        universe: u,
        degree: 0,
        size: 1,
        x: c.x + cap.x,
        y: c.y + cap.y,
      });
    nodes.set(galaxyId(u), {
      id: galaxyId(u),
      kind: "galaxy",
      label: uniName.get(u)!,
      universe: u,
      count,
      degree: 0,
      size: r * 2,
      x: c.x,
      y: c.y,
    });
  }

  const anchorOf = (u: string) => (collapsed.has(u) ? clusterId(u) : galaxyId(u));

  // ---- Orbit guide rings (galaxy view): visual guides only, never relationships.
  placedBodies.orbits.forEach((o, i) =>
    nodes.set(`orbit:${i}`, { id: `orbit:${i}`, kind: "orbit", label: "", universe: anchor, degree: 0, size: Math.max(o.rx, o.ry) * 2, box: { w: o.rx * 2, h: o.ry * 2 }, x: 0, y: 0 }),
  );

  // ---- Franchise frames and divergence junctions, from the lineage data.
  for (const [g, f] of formations) {
    const c = bodyCentre.get(g)!;
    nodes.set(`franchise:${g}`, {
      id: `franchise:${g}`,
      kind: "franchise",
      label: defs.get(g)!.name,
      universe: g,
      degree: 0,
      size: f.radius * 2,
      box: f.box,
      x: c.x,
      y: c.y,
    });
    for (const j of f.junctions) {
      const id = `junction:${j.shared}:${j.at ?? "divergence"}`;
      const atProject = j.at ? ix.project.get(j.at) : undefined;
      nodes.set(id, {
        id,
        kind: "junction",
        junction: "divergence",
        label: `${j.year ? `${j.year} ` : ""}divergence${atProject ? `\n${atProject.title}` : ""}`,
        universe: j.shared,
        ref: j.at,
        degree: 0,
        size: 34,
        x: c.x + j.x,
        y: c.y + j.y,
      });
      const from = j.at && nodes.has(nodeOf(j.at)) ? nodeOf(j.at) : anchorOf(j.shared);
      edges.set(`lineage:${from}>${id}`, {
        id: `lineage:${from}>${id}`,
        source: from,
        target: id,
        type: "lineage",
        relation: "diverges-from",
        confidence: "officially-confirmed",
        note: `The timelines diverge here${j.year ? ` (${j.year})` : ""}${atProject ? `, in ${atProject.title}` : ""}.`,
        cross: false,
        links: [],
      });
      for (const child of j.children) {
        const l = defs.get(child)!.lineage.find((x) => x.relation === "diverges-from")!;
        edges.set(`lineage:${id}>${child}`, {
          id: `lineage:${id}>${child}`,
          source: id,
          target: anchorOf(child),
          type: "lineage",
          relation: "diverges-from",
          confidence: l.confidence,
          note: l.note,
          cross: false,
          links: [],
        });
      }
    }
  }
  // Crossovers: universes whose characters meet in one project converge on a junction there, then
  // stay separate (their own galaxies are untouched).
  const crossovers = new Map<string, { target: string; at: string; sources: string[]; confidence: Confidence; notes: string[] }>();
  for (const u of data.universes)
    for (const l of u.lineage) {
      if (l.relation !== "crossover" || !l.at || !members.has(u.id) || !nodes.has(nodeOf(l.at))) continue;
      const key = `${l.universe}:${l.at}`;
      const cur = crossovers.get(key) ?? { target: l.universe, at: l.at, sources: [], confidence: l.confidence, notes: [] };
      cur.sources.push(u.id);
      cur.notes.push(l.note);
      crossovers.set(key, cur);
    }
  for (const [key, x] of crossovers) {
    const id = `crossover:${key}`;
    const target = nodes.get(nodeOf(x.at))!;
    const src = x.sources.map((u) => centre.get(u)!);
    const sx = src.reduce((s, p) => s + p.x, 0) / src.length;
    const sy = src.reduce((s, p) => s + p.y, 0) / src.length;
    // Halfway from the meeting universes towards the project, then out of any galaxy it lands in.
    let jx = (sx + target.x) / 2;
    let jy = (sy + target.y) / 2;
    for (const [u, c] of centre) {
      const r = radius.get(u)! + 40;
      const d = Math.hypot(jx - c.x, jy - c.y);
      if (d < r) {
        const dx = sx - c.x;
        const dy = sy - c.y;
        const len = Math.hypot(dx, dy) || 1;
        jx = c.x + (dx / len) * r;
        jy = c.y + (dy / len) * r;
      }
    }
    const atProject = ix.project.get(x.at)!;
    nodes.set(id, {
      id,
      kind: "junction",
      junction: "crossover",
      label: `Crossover\n${atProject.title}`,
      universe: x.sources[0],
      ref: x.at,
      degree: 0,
      size: 34,
      x: jx,
      y: jy,
    });
    for (const [i, u] of x.sources.entries())
      edges.set(`lineage:${u}>${id}`, {
        id: `lineage:${u}>${id}`,
        source: anchorOf(u),
        target: id,
        type: "lineage",
        relation: "crossover",
        confidence: x.confidence,
        note: x.notes[i],
        cross: false,
        links: [],
      });
    edges.set(`lineage:${id}>${x.at}`, {
      id: `lineage:${id}>${x.at}`,
      source: id,
      target: nodeOf(x.at),
      type: "lineage",
      relation: "crossover",
      confidence: x.confidence,
      note: `The ${x.sources.length === 1 ? "universe meets" : "universes meet"} ${uniName.get(x.target)} in ${atProject.title}, then stay separate.`,
      cross: false,
      links: [],
    });
  }

  // Other documented universe relationships (part of, altered from, related).
  for (const u of data.universes)
    for (const l of u.lineage) {
      if (l.relation === "diverges-from" || l.relation === "crossover" || !members.has(u.id) || !members.has(l.universe)) continue;
      const id = `lineage:${u.id}>${l.relation}>${l.universe}`;
      edges.set(id, {
        id,
        source: anchorOf(l.universe),
        target: anchorOf(u.id),
        type: "lineage",
        relation: l.relation,
        confidence: l.confidence,
        note: l.note,
        cross: false,
        links: [],
      });
    }

  // ---- Bridges: one aggregate link per pair of connected universes.
  const bridgeLinks = new Map<string, number[]>();
  data.connections.forEach((c, i) => {
    const a = universeOf(c.from);
    const b = universeOf(c.to);
    if (a === b) return;
    const key = [a, b].sort().join("|");
    bridgeLinks.set(key, [...(bridgeLinks.get(key) ?? []), i]);
  });
  for (const [key, links] of bridgeLinks) {
    const [a, b] = key.split("|");
    const id = `bridge:${key}`;
    edges.set(id, {
      id,
      source: anchorOf(a),
      target: anchorOf(b),
      type: "bridge",
      confidence: links.every((i) => isOfficial(data.connections[i])) ? "officially-confirmed" : "strongly-supported",
      note: `${links.length} connection${links.length === 1 ? "" : "s"} between ${uniName.get(a)} and ${uniName.get(b)}`,
      cross: true,
      links,
      universes: [a, b],
    });
  }

  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}
