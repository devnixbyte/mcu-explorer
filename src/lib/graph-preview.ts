import { buildGraph, type GraphNode, type LayoutShape } from "./graph";
import type { Dataset } from "./schema";

/**
 * A compact summary of the default Universe map, computed on the server so the overview can be
 * drawn in the first HTML response while the interactive graph (and its library) loads: universe
 * boundaries, franchise frames, labels with Earth numbers and counts, and a dot per project in its
 * final position. Positions come from the same layout the interactive graph uses.
 */
export interface GraphPreview {
  /** Bounding box of the universes, as the interactive graph frames it on load. */
  box: [number, number, number, number];
  galaxies: { u: string; x: number; y: number; r: number; label: string; count: number }[];
  frames: { x: number; y: number; w: number; h: number; label: string; u: string }[];
  /** [x, y, radius, universe index] per project. */
  dots: [number, number, number, number][];
  universes: string[];
}

const cache = new WeakMap<Dataset, Partial<Record<LayoutShape, GraphPreview>>>();

export function graphPreview(data: Dataset, shape: LayoutShape = "wide"): GraphPreview {
  const hit = cache.get(data)?.[shape];
  if (hit) return hit;
  const g = buildGraph(data, { collapsed: [], showCharacters: false, layout: "galaxy", shape });
  const uni = new Map(data.universes.map((u) => [u.id, u]));
  const universes = data.universes.map((u) => u.id);
  const round = (n: number) => Math.round(n);
  const galaxies = g.nodes.filter((n) => n.kind === "galaxy");
  const extent = (n: GraphNode) => [n.x - n.size / 2, n.y - n.size / 2, n.x + n.size / 2, n.y + n.size / 2];
  const ex = galaxies.map(extent);
  const preview: GraphPreview = {
    box: [Math.min(...ex.map((e) => e[0])), Math.min(...ex.map((e) => e[1])), Math.max(...ex.map((e) => e[2])), Math.max(...ex.map((e) => e[3]))].map(round) as GraphPreview["box"],
    galaxies: galaxies.map((n) => {
      const u = uni.get(n.universe)!;
      return { u: n.universe, x: round(n.x), y: round(n.y), r: round(n.size / 2), label: u.earth.primary ? `${u.earth.primary.number} · ${u.name}` : u.name, count: n.count ?? 0 };
    }),
    frames: g.nodes
      .filter((n) => n.kind === "franchise" && n.box)
      .map((n) => ({ x: round(n.x), y: round(n.y), w: round(n.box!.w), h: round(n.box!.h), label: n.label, u: n.universe })),
    dots: g.nodes.filter((n) => n.kind === "project").map((n) => [round(n.x), round(n.y), round(n.size / 2), universes.indexOf(n.universe)]),
    universes,
  };
  cache.set(data, { ...cache.get(data), [shape]: preview });
  return preview;
}
