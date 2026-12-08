"use client";

import { ControlButton } from "@/components/canvas-chrome";
import cytoscape, { type Core, type ElementDefinition, type NodeSingular, type StylesheetJson } from "cytoscape";
import { Maximize, Minimize2, Minus, Plus, RefreshCw } from "lucide-react";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import {
  CONFIDENCE_COLOR,
  CONFIDENCE_LABEL,
  CONNECTION_COLOR,
  CONNECTION_LABEL,
  CONTINUITY_COLOR,
  CONTINUITY_LABEL,
  STATUS_COLOR,
  STATUS_LABEL,
  TYPE_LABEL,
} from "@/lib/derive";
import type { Confidence } from "@/lib/schema";
import { galaxyId, LINEAGE_STYLE, MAP_VIEW_KEY, type GraphEdge, type GraphNode } from "@/lib/graph";
import { loader } from "@/lib/loader";
import { TOKENS } from "@/lib/design-tokens";

export type ViewMode = "poster" | "icon" | "compact";

export interface GraphHandle {
  focus: (id: string) => void;
  focusUniverse: (universe: string) => void;
  fit: () => void;
}

interface UniverseMeta {
  name: string;
  /** Official Earth number, or null when none is established (never guessed). */
  earth: string | null;
  tagline: string;
  color: string;
}

/** Edge length of the map thumbnails (scripts/make-thumbnails.mjs). */
const THUMB_PX = 96;

interface Props {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Ring colour per node id (universe or canon colour). */
  colors: Record<string, string>;
  universes: Record<string, UniverseMeta>;
  /** Poster or portrait URL per node id, when one exists (small thumbnails for the map). */
  images: Record<string, string>;
  /** Full-size artwork per node id, swapped in for nodes drawn larger than a thumbnail. */
  fullImages?: Record<string, string>;
  /** Symbol per node id: icon view, and the fallback when there is no poster. */
  glyphs: Record<string, string>;
  view: ViewMode;
  hidden: Set<string>;
  /** Connection types and certainties switched off. */
  hiddenEdgeTypes: Set<string>;
  showCross: boolean;
  selected: string | null;
  selectedEdge: string | null;
  highlight: Set<string> | null;
  onSelect: (id: string | null) => void;
  onSelectEdge: (edge: GraphEdge | null) => void;
  onToggleUniverse: (universe: string) => void;
  /** Called once the graph has drawn its first frame. */
  onReady?: () => void;
  /** Identifies the current arrangement; a saved viewport is only restored onto the same one. */
  viewKey?: string;
  /** Restore the previous viewing position on first draw (not when a link asks for a focus). */
  restoreView?: boolean;
  insets: { left: number; right: number; top: number; bottom: number };
  ref?: Ref<GraphHandle>;
}

/** Line style family: solid for official links, dashed for inferred, dotted for fan theories. */
export const evidenceOf = (c: Confidence) =>
  c === "fan-theory"
    ? "theory"
    : c === "officially-confirmed" || c === "officially-connected"
      ? "official"
      : "inferred";

const SHAPE: Record<string, string> = {
  movie: "ellipse",
  series: "round-hexagon",
  animated: "round-octagon",
  special: "round-pentagon",
  short: "round-heptagon",
};

const nodeShape = (n: GraphNode) => (n.kind === "project" ? SHAPE[n.type!] : "ellipse");

const nodeLabel = (n: GraphNode) => (n.kind === "cluster" ? `${n.label}\n+${n.count} titles` : n.label);

function toElements(nodes: GraphNode[], edges: GraphEdge[], colors: Record<string, string>): ElementDefinition[] {
  return [
    ...nodes.map((n) => ({
      group: "nodes" as const,
      data: {
        id: n.id,
        ref: n.ref,
        label: nodeLabel(n),
        kind: n.kind,
        universe: n.universe,
        shape: nodeShape(n),
        color: colors[n.id] ?? "#888",
        size: n.size,
        ...(n.box ? { w: n.box.w, h: n.box.h } : {}),
      },
      classes: [n.kind, n.prominence ?? "", n.upcoming ? "upcoming" : "", n.uncertain ? "uncertain" : "", n.unplaced ? "unplaced" : ""].join(" "),
      position: { x: n.x, y: n.y },
      // Frames, junctions and captions are part of the map, not things to drag about.
      grabbable: n.kind === "project" || n.kind === "cluster" || n.kind === "character" || n.kind === "galaxy",
    })),
    ...edges.map((e) => ({
      group: "edges" as const,
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        type: e.type,
        confidence: e.confidence,
        evidence: evidenceOf(e.confidence),
        cross: e.cross,
        color:
          e.type === "appears"
            ? TOKENS.lineStrong
            : e.type === "bridge"
              ? "#a78bfa"
              : e.type === "lineage"
                ? LINEAGE_STYLE[e.relation!].color
                : CONNECTION_COLOR[e.type],
        width: e.type === "bridge" ? Math.min(3 + e.links.length * 1.6, 18) : e.type === "lineage" ? (e.relation === "diverges-from" ? 3.4 : 2.4) : e.type === "continues" ? 2.2 : 1.6,
        label: e.type === "bridge" ? String(e.links.length) : "",
      },
      classes: [e.type, e.relation ? `rel-${e.relation}` : "", evidenceOf(e.confidence), e.cross ? "cross" : ""].join(" "),
    })),
  ];
}

const sizeOf = (ele: NodeSingular) => {
  const base = ele.data("size") as number;
  const kind = ele.data("kind") as string;
  if (kind === "galaxy" || kind === "franchise" || kind === "caption" || kind === "junction" || kind === "orbit") return base;
  const compact = ele.hasClass("compact") ? 0.42 : 1;
  return base * compact * (ele.data("hover") ? 1.2 : 1);
};

const style = (font: string): StylesheetJson => [
  {
    selector: "node",
    style: {
      "z-index-compare": "manual",
      "z-index": 4,
      width: sizeOf as never,
      height: sizeOf as never,
      shape: "data(shape)" as never,
      "background-color": TOKENS.surface,
      // A slim universe-coloured frame with a restrained glow of the same colour.
      "border-width": 2.5,
      "border-color": "data(color)",
      label: "data(label)",
      color: "#e2e1e6",
      "font-family": font,
      "font-size": 11,
      "font-weight": 600,
      "text-valign": "bottom",
      "text-margin-y": 6,
      "text-wrap": "wrap",
      "text-max-width": "120px",
      "min-zoomed-font-size": 11,
      "text-outline-color": TOKENS.bg,
      "text-outline-width": 2.5,
      "underlay-color": "data(color)",
      "underlay-shape": "ellipse",
      "underlay-padding": 5,
      "underlay-opacity": 0.18,
      "transition-property": "opacity, underlay-opacity, underlay-padding, border-width, outline-opacity, width, height",
      "transition-duration": 220,
    },
  },
  // Poster artwork, cropped to the frame and biased towards the top where faces and titles sit.
  {
    selector: "node.poster",
    style: {
      "background-image": "data(image)",
      "background-fit": "cover",
      "background-clip": "node",
      "background-position-y": "18%",
      "background-image-crossorigin": "anonymous",
      // Posters carry the colour on a slightly stronger glow, so the artwork reads first.
      "underlay-opacity": 0.24,
      "underlay-padding": 6,
    },
  },
  {
    selector: "node.glyph",
    style: {
      "background-image": "data(image)",
      "background-fit": "none",
      "background-width": "56%",
      "background-height": "56%",
      "background-clip": "none",
      "background-fill": "radial-gradient",
      "background-gradient-stop-colors": [TOKENS.surfaceHover, TOKENS.bg] as never,
    },
  },
  { selector: "node.compact", style: { "border-width": 2.5, "text-margin-y": 4 } },
  // Major crossovers: larger, with a second offset ring in the universe colour, always labelled.
  {
    selector: "node.hub",
    style: {
      "font-size": 15,
      "min-zoomed-font-size": 8,
      color: TOKENS.text,
      "border-width": 3,
      "outline-width": 1.5,
      "outline-color": "data(color)",
      "outline-offset": 4,
      "outline-opacity": 0.55,
      "underlay-padding": 12,
      "underlay-opacity": 0.3,
    },
  },
  {
    selector: "node.upcoming",
    style: {
      "border-style": "dashed",
      "border-dash-pattern": [6, 4] as never,
      "border-width": 3.5,
      "underlay-opacity": 0.42,
      "underlay-padding": 10,
    },
  },
  // Canon status not established: a dotted amber halo outside the frame.
  {
    selector: "node.uncertain",
    style: {
      "outline-width": 2.5,
      "outline-color": "#fbbf24",
      "outline-style": "dotted",
      "outline-offset": 4,
      "outline-opacity": 0.95,
    },
  },
  {
    selector: "node.cluster",
    style: {
      "border-style": "double",
      "border-width": 6,
      "font-size": 13,
      "min-zoomed-font-size": 4,
      color: TOKENS.text,
      "underlay-opacity": 0.3,
      "underlay-padding": 14,
    },
  },
  {
    selector: "node.character",
    style: { "border-width": 2, "font-size": 9, color: TOKENS.textMuted, "underlay-opacity": 0 },
  },
  // Universe boundaries: a faint tinted disc with a thin ring, beneath everything else.
  {
    selector: "node.galaxy",
    style: {
      "z-index": 0,
      label: "",
      "background-fill": "radial-gradient",
      "background-gradient-stop-colors": ((ele: NodeSingular) => [ele.data("color"), TOKENS.bg]) as never,
      "background-gradient-stop-positions": [0, 100] as never,
      "background-opacity": 0.1,
      // A clearer, thin boundary ring and a soft wash of light around each universe.
      "border-width": 1.25,
      "border-opacity": 0.62,
      "underlay-opacity": 0.05,
      "underlay-padding": 30,
      "transition-property": "opacity, width, height",
    },
  },
  // Orbit guide rings around the Sacred Timeline: visual guides only, beneath everything.
  {
    selector: "node.orbit",
    style: {
      "z-index": 0,
      shape: "ellipse",
      // Circles on wide screens; matching ellipses when the layout is stretched for portrait screens.
      width: "data(w)",
      height: "data(h)",
      label: "",
      "background-opacity": 0,
      "border-width": 1,
      "border-color": "#ffffff",
      "border-opacity": 0.07,
      "border-style": "dashed",
      "border-dash-pattern": [3, 9] as never,
      "underlay-opacity": 0,
      events: "no",
    },
  },
  // Franchise grouping: a dashed frame around its continuities, labelled at the top. Not a universe.
  {
    selector: "node.franchise",
    style: {
      "z-index": 0,
      shape: "round-rectangle",
      width: "data(w)",
      height: "data(h)",
      "corner-radius": "48" as never,
      "background-opacity": 0,
      "border-width": 1.5,
      "border-style": "dashed",
      "border-dash-pattern": [12, 8] as never,
      "border-opacity": 0.6,
      "underlay-opacity": 0,
      label: "data(label)",
      "text-transform": "uppercase",
      "text-valign": "top",
      "text-margin-y": -12,
      "font-size": 18,
      "font-weight": 700,
      color: "data(color)",
      "min-zoomed-font-size": 3,
      "text-max-width": "600px",
      events: "no",
    },
  },
  // Divergence junction: where timelines split.
  {
    selector: "node.junction",
    style: {
      "z-index": 6,
      shape: "diamond",
      "background-color": "data(color)",
      "border-width": 2,
      "border-color": TOKENS.text,
      "underlay-color": "data(color)",
      "underlay-opacity": 0.35,
      "underlay-padding": 10,
      "font-size": 13,
      color: TOKENS.text,
      "text-max-width": "220px",
      "min-zoomed-font-size": 4,
    },
  },
  // "Unplaced" caption above the projects with no known story placement.
  {
    selector: "node.caption",
    style: {
      "background-opacity": 0,
      "border-width": 0,
      "underlay-opacity": 0,
      "text-valign": "center",
      "text-margin-y": 0,
      "font-size": 11,
      "font-weight": 500,
      "font-style": "italic",
      color: TOKENS.textDim,
      "min-zoomed-font-size": 5,
      "text-max-width": "260px",
      events: "no",
    },
  },
  {
    selector: "edge",
    style: {
      "z-index-compare": "manual",
      "z-index": 2,
      // Thinner lines at higher opacity: easier to follow against the dark canvas, less heavy.
      width: ((ele: cytoscape.EdgeSingular) => Math.max(0.8, (ele.data("width") as number) * 0.78)) as never,
      "line-color": "data(color)",
      "target-arrow-color": "data(color)",
      "target-arrow-shape": "triangle",
      "arrow-scale": 0.7,
      "curve-style": "bezier",
      opacity: 0.62,
      "transition-property": "opacity, width",
      "transition-duration": 220,
    },
  },
  { selector: "edge.cross", style: { opacity: 0.72 } },
  // Universe relationships: solid for a divergence, dashed / dotted for the looser relations.
  { selector: "edge.lineage", style: { opacity: 0.85, "curve-style": "straight", "arrow-scale": 1, "z-index": 3 } },
  { selector: "edge.rel-part-of", style: { "line-style": "dashed", "line-dash-pattern": LINEAGE_STYLE["part-of"].dash as never } },
  { selector: "edge.rel-altered-from", style: { "line-style": "dashed", "line-dash-pattern": LINEAGE_STYLE["altered-from"].dash as never } },
  { selector: "edge.rel-related", style: { "line-style": "dashed", "line-dash-pattern": LINEAGE_STYLE.related.dash as never } },
  { selector: "edge.references, edge.thematic", style: { opacity: 0.42 } },
  { selector: "edge.appears", style: { "target-arrow-shape": "none", width: 0.8, opacity: 0.22 } },
  { selector: "edge.inferred", style: { "line-style": "dashed", "line-dash-pattern": [7, 5] as never } },
  { selector: "edge.theory", style: { "line-style": "dashed", "line-dash-pattern": [2, 5] as never } },
  // Universe-to-universe bridges: wide, soft ribbons whose width counts the links they carry.
  {
    selector: "edge.bridge",
    style: {
      "z-index": 1,
      "curve-style": "straight",
      "line-style": "solid",
      "target-arrow-shape": "none",
      "line-fill": "linear-gradient",
      "line-gradient-stop-colors": ((ele: cytoscape.EdgeSingular) => [
        ele.source().data("color"),
        ele.target().data("color"),
      ]) as never,
      opacity: 0.2,
      label: "data(label)",
      "font-family": font,
      "font-size": 11,
      "font-weight": 700,
      color: TOKENS.text,
      "text-background-color": TOKENS.bgRaised,
      "text-background-opacity": 0.92,
      "text-background-padding": "3px",
      "text-background-shape": "roundrectangle",
      "text-border-width": 1,
      "text-border-color": TOKENS.lineStrong,
      "text-border-opacity": 1,
      "min-zoomed-font-size": 6,
    },
  },
  { selector: ".filtered", style: { display: "none" } },
  { selector: ".dim", style: { opacity: 0.08, "underlay-opacity": 0, "text-opacity": 0, "outline-opacity": 0 } },
  { selector: "node.galaxy.dim", style: { opacity: 0.35 } },
  {
    selector: "node.lit",
    style: { "z-index": 8, "underlay-opacity": 0.36, "underlay-padding": 12, "min-zoomed-font-size": 0 },
  },
  // Hover: the glow lifts and the node comes forward.
  {
    selector: "node[?hover]",
    style: { "z-index": 9, "underlay-opacity": 0.42, "underlay-padding": 9, "min-zoomed-font-size": 0 },
  },
  // Selected: a white frame inside a ring of the universe colour, so it reads at any zoom.
  {
    selector: "node.selected",
    style: {
      "z-index": 10,
      "border-width": 3.5,
      "border-color": "#ffffff",
      "outline-width": 2,
      "outline-color": "data(color)",
      "outline-offset": 5,
      "outline-opacity": 0.9,
      "outline-style": "solid",
      "underlay-opacity": 0.5,
      "underlay-padding": 20,
      "font-size": 16,
      "min-zoomed-font-size": 0,
    },
  },
  {
    selector: "edge.lit",
    style: {
      "z-index": 5,
      opacity: 1,
      "line-style": "dashed",
      "line-dash-pattern": [10, 6] as never,
      "underlay-color": "data(color)",
      "underlay-opacity": 0.25,
      "underlay-padding": 4,
    },
  },
  { selector: "edge.lit.continues, edge.lit.sets-up", style: { width: 3.2 } },
  { selector: "edge.bridge.lit", style: { opacity: 0.55, "line-style": "solid" } },
  {
    selector: "edge.picked",
    style: { "z-index": 9, opacity: 1, "underlay-color": "#ffffff", "underlay-opacity": 0.2, "underlay-padding": 6 },
  },
  // Touch, zoomed out: lines ignore taps, so a finger aimed at a universe or project is not caught
  // by a connection crossing it. Lines become tappable again once zoomed in.
  {
    selector: "edge.notap",
    style: { events: "no" },
  },
];

export default function GraphCanvas({
  nodes,
  edges,
  colors,
  universes,
  images,
  fullImages,
  glyphs,
  view,
  hidden,
  hiddenEdgeTypes,
  showCross,
  selected,
  selectedEdge,
  highlight,
  onSelect,
  onSelectEdge,
  onToggleUniverse,
  onReady,
  viewKey,
  restoreView,
  insets,
  ref,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const handlers = useRef({ onSelect, onSelectEdge, onToggleUniverse });
  const insetsRef = useRef(insets);
  const selectedRef = useRef(selected);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const edgeById = useMemo(() => new Map(edges.map((e) => [e.id, e])), [edges]);
  const lookups = useRef({ nodeById, edgeById });
  const universesRef = useRef(universes);
  // Level of detail for artwork: nodes start with thumbnails; once a node in view needs more screen
  // pixels than its thumbnail has (zoomed in, especially on high-density screens), it gets the full
  // poster, kept from then on so zooming back out costs nothing.
  const upgraded = useRef(new Set<string>());
  const artRef = useRef({ view, fullImages });
  const viewKeyRef = useRef(viewKey);
  /** Starts the flowing-dash animation when edges are highlighted (it stops itself when none are). */
  const flowRef = useRef<() => void>(() => {});
  useEffect(() => {
    handlers.current = { onSelect, onSelectEdge, onToggleUniverse };
    insetsRef.current = insets;
    selectedRef.current = selected;
    lookups.current = { nodeById, edgeById };
    universesRef.current = universes;
    artRef.current = { view, fullImages };
    viewKeyRef.current = viewKey;
  });
  const [tip, setTip] = useState<
    | { kind: "node"; x: number; y: number; node: GraphNode }
    | { kind: "edge"; x: number; y: number; edge: GraphEdge }
    | { kind: "galaxy"; x: number; y: number; node: GraphNode }
    | null
  >(null);
  const [ready, setReady] = useState(false);
  /** Screen positions of the universe name tags, kept in step with the canvas. */
  const [tags, setTags] = useState<{ u: string; x: number; y: number; w: number; dim: boolean; compact: boolean }[]>([]);
  // A universe to zoom to once its folded node has been expanded (touch: tap to open).
  const pendingFocus = useRef<string | null>(null);

  /** Moves the camera so `eles` fill the area not covered by panels. */
  type Framable = Pick<cytoscape.Collection, "empty" | "boundingBox">;
  const frame = (eles: Framable | undefined, maxZoom = 1.6, duration = 500) => {
    const cy = cyRef.current;
    if (!cy || !eles || eles.empty()) return;
    const i = insetsRef.current;
    const bb = eles.boundingBox({ includeLabels: false, includeOverlays: false, includeUnderlays: false });
    const w = Math.max(cy.width() - i.left - i.right - 60, 120);
    const h = Math.max(cy.height() - i.top - i.bottom - 60, 120);
    const zoom = Math.max(cy.minZoom(), Math.min(maxZoom, w / bb.w, h / bb.h));
    const pan = {
      x: i.left + 30 + w / 2 - zoom * (bb.x1 + bb.w / 2),
      y: i.top + 30 + h / 2 - zoom * (bb.y1 + bb.h / 2),
    };
    if (duration) cy.animate({ zoom, pan }, { duration, easing: "ease-in-out-cubic" });
    else cy.viewport({ zoom, pan });
  };
  const frameRef = useRef(frame);
  useEffect(() => {
    frameRef.current = frame;
  });

  // ---- Create the Cytoscape instance once.
  useEffect(() => {
    const font = getComputedStyle(document.body).fontFamily;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const cy = cytoscape({
      container: container.current,
      style: style(font),
      minZoom: 0.06,
      maxZoom: 3,
      boxSelectionEnabled: false,
      autounselectify: true,
      // On touch screens a one-finger drag always pans the map; dragging a universe by accident
      // (when the drag starts on it) is the most common mobile mis-touch.
      autoungrabify: coarse,
      // Skip label and edge work while the viewport is moving.
      textureOnViewport: true,
      pixelRatio: Math.min(window.devicePixelRatio, 2),
    });
    cyRef.current = cy;
    const clear = () => {
      handlers.current.onSelect(null);
      handlers.current.onSelectEdge(null);
    };

    let pendingFold: ReturnType<typeof setTimeout> | undefined;
    cy.on("tap", (e) => {
      if (e.target === cy) clear();
    });
    cy.on("tap", "node", (e) => {
      const n = e.target as NodeSingular;
      const kind = n.data("kind");
      if (kind === "galaxy" && coarse) {
        // Touch: tapping a universe zooms to it (folding stays on its name tag and in the sidebar,
        // so an imprecise tap can never fold it away).
        frameRef.current(n, 1.4, 650);
        clear();
        return;
      }
      if (kind === "cluster" && coarse) {
        // Touch: tapping a folded universe opens it and zooms to it.
        pendingFocus.current = n.data("universe");
        handlers.current.onToggleUniverse(n.data("universe"));
        return;
      }
      if (kind === "galaxy") {
        // Clicking the ring itself folds the universe; clicking inside it is like clicking space.
        // The fold waits a moment so a double-click (zoom) can cancel it.
        const c = n.position();
        const d = Math.hypot(e.position.x - c.x, e.position.y - c.y);
        if (Math.abs(d - n.width() / 2) < 10 / cy.zoom()) {
          clearTimeout(pendingFold);
          pendingFold = setTimeout(() => handlers.current.onToggleUniverse(n.data("universe")), 280);
        } else clear();
        return;
      }
      handlers.current.onSelectEdge(null);
      // A divergence junction opens the project where the divergence happens.
      if (kind === "junction") return handlers.current.onSelect(n.data("ref") ?? null);
      handlers.current.onSelect(n.id());
    });
    cy.on("tap", "edge", (e) => {
      const edge = lookups.current.edgeById.get(e.target.id());
      if (!edge || edge.type === "appears" || edge.type === "lineage") return;
      handlers.current.onSelect(null);
      handlers.current.onSelectEdge(edge);
    });
    cy.on("dbltap", "node.galaxy, node.cluster", (e) => {
      clearTimeout(pendingFold);
      frameRef.current(e.target, 1.4, 650);
    });

    // Dragging a galaxy carries its whole universe with it.
    let last: { x: number; y: number } | null = null;
    cy.on("grab", "node.galaxy", (e) => {
      last = { ...e.target.position() };
      setTip(null);
    });
    cy.on("drag", "node.galaxy", (e) => {
      if (!last) return;
      const p = e.target.position();
      const dx = p.x - last.x;
      const dy = p.y - last.y;
      last = { ...p };
      const u = e.target.data("universe");
      cy.nodes()
        .filter((n) => n.data("universe") === u && n.data("kind") !== "galaxy")
        .shift({ x: dx, y: dy });
    });
    cy.on("free", "node.galaxy", () => (last = null));
    // Dragging a project out to the edge widens its galaxy to keep it inside.
    cy.on("dragfree", "node.project, node.character", (e) => {
      const n = e.target as NodeSingular;
      const g = cy.getElementById(galaxyId(n.data("universe")));
      if (g.empty()) return;
      const c = g.position();
      const need = Math.hypot(n.position().x - c.x, n.position().y - c.y) + n.width() / 2 + 40;
      if (need > g.width() / 2) g.data("size", need * 2);
    });

    const at = (e: cytoscape.EventObject) => ({ x: e.renderedPosition.x, y: e.renderedPosition.y });
    cy.on("mouseover", "node", (e) => {
      const n = e.target as NodeSingular;
      const kind = n.data("kind");
      const meta = lookups.current.nodeById.get(n.id());
      container.current!.style.cursor = kind === "galaxy" ? "move" : "pointer";
      if (!meta) return;
      if (kind === "galaxy") return setTip({ kind: "galaxy", ...at(e), node: meta });
      n.data("hover", 1);
      const p = n.renderedPosition();
      setTip({ kind: "node", x: p.x, y: p.y - n.renderedOuterHeight() / 2, node: meta });
    });
    cy.on("mouseout", "node", (e) => {
      e.target.removeData("hover");
      container.current!.style.cursor = "grab";
      setTip(null);
    });
    cy.on("mouseover", "edge", (e) => {
      const edge = lookups.current.edgeById.get(e.target.id());
      if (!edge || edge.type === "appears") return;
      container.current!.style.cursor = "pointer";
      setTip({ kind: "edge", ...at(e), edge });
    });
    cy.on("mouseout", "edge", () => {
      container.current!.style.cursor = "grab";
      setTip(null);
    });
    cy.on("viewport", () => setTip(null));
    let upgradeTimer: ReturnType<typeof setTimeout> | undefined;
    const upgradeVisible = () => {
      const { view: v, fullImages: full } = artRef.current;
      if (v !== "poster" || !full) return;
      const ext = cy.extent();
      cy.batch(() =>
        cy.nodes(".poster").forEach((n) => {
          const id = n.id();
          if (upgraded.current.has(id) || !full[id] || n.renderedWidth() * window.devicePixelRatio <= THUMB_PX) return;
          const p = n.position();
          if (p.x < ext.x1 || p.x > ext.x2 || p.y < ext.y1 || p.y > ext.y2) return;
          upgraded.current.add(id);
          n.data("image", full[id]);
        }),
      );
    };
    // Touch: a one-finger drag pans the map wherever it starts. Cytoscape only pans from empty
    // space, and nodes cover most of the map; two-finger pinches are left to Cytoscape.
    if (coarse) {
      let last: { x: number; y: number } | null = null;
      const fingers = (e: cytoscape.EventObject) => (e.originalEvent as unknown as TouchEvent | undefined)?.touches?.length ?? 0;
      cy.on("tapstart", "node", (e) => {
        last = fingers(e) === 1 ? { ...e.renderedPosition } : null;
      });
      cy.on("tapdrag", (e) => {
        if (!last) return;
        if (fingers(e) !== 1) return void (last = null);
        cy.panBy({ x: e.renderedPosition.x - last.x, y: e.renderedPosition.y - last.y });
        last = { ...e.renderedPosition };
      });
      cy.on("tapend", () => {
        last = null;
      });
    }

    // Touch: connections only take taps once zoomed in far enough to aim at one.
    let edgesTappable: boolean | null = null;
    const syncEdgeTaps = () => {
      if (!coarse) return;
      const on = cy.zoom() >= 0.55;
      if (on === edgesTappable) return;
      edgesTappable = on;
      cy.batch(() => (on ? cy.edges().removeClass("notap") : cy.edges().addClass("notap")));
    };
    cy.on("viewport", syncEdgeTaps);
    cy.on("add", "edge", (e) => {
      if (coarse && edgesTappable === false) e.target.addClass("notap");
    });
    // Remember where the reader is, for the next visit.
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    cy.on("viewport", () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        try {
          localStorage.setItem(MAP_VIEW_KEY, JSON.stringify({ key: viewKeyRef.current, zoom: cy.zoom(), pan: cy.pan(), w: cy.width(), h: cy.height() }));
        } catch {}
      }, 500);
    });
    cy.on("viewport", () => {
      clearTimeout(upgradeTimer);
      upgradeTimer = setTimeout(upgradeVisible, 180);
    });

    // Screen boxes of the map's own controls, relative to the canvas; cached briefly so panning
    // does not force a layout read on every frame.
    let chromeCache: { at: number; rects: { x0: number; x1: number; y0: number; y1: number }[] } = { at: 0, rects: [] };
    const chromeRects = () => {
      const now = performance.now();
      if (now - chromeCache.at > 400) {
        const host = container.current!.getBoundingClientRect();
        const root = container.current!.closest("[data-graph-root]") ?? container.current!.parentElement!;
        chromeCache = {
          at: now,
          rects: [...root.querySelectorAll("[data-graph-chrome]")].map((el) => {
            const r = el.getBoundingClientRect();
            return { x0: r.left - host.left - 6, x1: r.right - host.left + 6, y0: r.top - host.top - 6, y1: r.bottom - host.top + 6 };
          }),
        };
      }
      return chromeCache.rects.map((r) => ({ ...r }));
    };

    // Name tags are HTML (always legible, keyboard-reachable); follow the rings on every frame drawn.
    let tagFrame = 0;
    cy.on("render", () => {
      if (tagFrame) return;
      tagFrame = requestAnimationFrame(() => {
        tagFrame = 0;
        // Collision-aware placement: each tag sits on its galaxy's top edge, or the next free spot
        // (bottom edge, then further out), and never overprints another tag or leaves the canvas.
        // The visible area: clear of the sidebar, the title and any open side panel.
        const ins = insetsRef.current;
        const narrow = cy.width() < 640;
        const L = ins.left + 8;
        const R = cy.width() - ins.right - 8;
        const T = Math.max(ins.top + 40, 16);
        const B = cy.height() - Math.max(ins.bottom, 16);
        // Half the tag height (taller tags on touch screens).
        const TH = coarse ? 24 : 15;
        // Map controls (zoom buttons, search & legend) are never covered by a tag.
        const placed: { x0: number; x1: number; y0: number; y1: number }[] = chromeRects();
        const est = (u: string, w: number) => {
          if (w < 24) return 48;
          const m = universesRef.current[u];
          const count = String(lookups.current.nodeById.get(galaxyId(u))?.count ?? 0).length;
          const full = 52 + Math.min(m?.name.length ?? 12, 30) * 6.3 + (m?.earth && w >= 24 ? m.earth.length * 6.2 + 6 : 0) + count * 7;
          // Narrow screens: no fold button on the tag, and names cap at the tag's max width.
          return narrow ? Math.min(full - 26, 216) : Math.min(full, 246);
        };
        const COMPACT_W = coarse ? 56 : 46;
        const raw = cy
          .nodes(".galaxy")
          .filter((g) => !g.hasClass("filtered"))
          .map((g: NodeSingular) => ({ g, p: g.renderedPosition(), r: g.renderedWidth() / 2 }))
          // Galaxies entirely out of view get no tag (a pinned tag there would point at nothing).
          .filter(({ p, r }) => p.x + r > L && p.x - r < R && p.y + r > T && p.y - r < B)
          .sort((a, b) => b.r - a.r);
        // A tag must not cover another universe's projects (the inner part of its galaxy).
        const covers = (box: { x0: number; x1: number; y0: number; y1: number }, self: NodeSingular) =>
          raw.some(({ g, p, r }) => {
            if (g === self || r < 12) return false;
            const nx = Math.min(Math.max(p.x, box.x0), box.x1);
            const ny = Math.min(Math.max(p.y, box.y0), box.y1);
            return Math.hypot(nx - p.x, ny - p.y) < r * 0.85;
          });
        const free = (box: { x0: number; x1: number; y0: number; y1: number }) =>
          placed.every((q) => box.x1 < q.x0 || box.x0 > q.x1 || box.y1 < q.y0 || box.y0 > q.y1);
        // Level of detail: the full tag where there is room, else a compact dot-and-count tag, else
        // no tag until the user zooms in (the largest universe, the Sacred Timeline, always has one).
        const out: { u: string; x: number; y: number; w: number; dim: boolean; compact: boolean }[] = [];
        raw.forEach(({ g, p, r }, i) => {
          const u = g.data("universe") as string;
          for (const compact of [false, true]) {
            const w = compact ? COMPACT_W : est(u, r * 2);
            // Top edge, bottom edge, then further out, then beside the galaxy.
            const tries: [number, number][] = [
              [0, -r],
              [0, r],
              [0, -r - 30],
              [0, r + 30],
              [-(r + w / 2 + 8), 0],
              [r + w / 2 + 8, 0],
              [0, -r - 60],
              [0, r + 60],
              [-(r + w / 2 + 8), -32],
              [r + w / 2 + 8, -32],
              [0, -r - 90],
              [0, r + 90],
            ];
            for (const pass of [true, false])
              for (const [dx, dy] of tries) {
                const cx = Math.min(Math.max(p.x + dx, L + w / 2), R - w / 2);
                const cyy = Math.min(Math.max(p.y + dy, T), B - TH);
                const box = { x0: cx - w / 2 - 4, x1: cx + w / 2 + 4, y0: cyy - TH, y1: cyy + TH };
                // First pass also keeps clear of other galaxies; the second only of other tags.
                if (free(box) && (!pass || !covers(box, g))) {
                  placed.push(box);
                  out.push({ u, x: cx, y: cyy, w: r * 2, dim: g.hasClass("dim"), compact });
                  return;
                }
              }
          }
          if (i === 0) {
            const x = Math.min(Math.max(p.x, L + COMPACT_W / 2), R - COMPACT_W / 2);
            const y = Math.min(Math.max(p.y - r, T), B - TH);
            placed.push({ x0: x - COMPACT_W / 2, x1: x + COMPACT_W / 2, y0: y - TH, y1: y + TH });
            out.push({ u, x, y, w: r * 2, dim: g.hasClass("dim"), compact: true });
          }
        });
        setTags(out);
      });
    });

    // Flowing dashes along highlighted connections.
    let raf = 0;
    let offset = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Runs only while something is highlighted; otherwise the map does no work when idle.
    const tick = () => {
      const lit = cy.edges(".lit").not(".bridge");
      if (lit.empty()) {
        raf = 0;
        return;
      }
      offset = (offset - 0.6) % 160;
      lit.style("line-dash-offset", offset);
      raf = requestAnimationFrame(tick);
    };
    flowRef.current = () => {
      if (!still && !raf) raf = requestAnimationFrame(tick);
    };

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(tagFrame);
      clearTimeout(upgradeTimer);
      clearTimeout(saveTimer);
      clearTimeout(pendingFold);
      cy.destroy();
      cyRef.current = null;
    };
  }, []);

  // ---- Sync elements and positions. Existing nodes glide to their new place.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const next = toElements(nodes, edges, colors);
    const nextIds = new Set(next.map((e) => e.data.id!));
    const first = cy.elements().empty();
    const before = new Map(
      cy.nodes(".galaxy, .cluster").map((n) => [n.data("universe") as string, { ...n.position() }]),
    );
    cy.batch(() => {
      cy.elements()
        .filter((e) => !nextIds.has(e.id()))
        .remove();
      for (const el of next) {
        const existing = cy.getElementById(el.data.id!);
        if (existing.nonempty()) {
          if (el.group === "nodes") {
            existing.data({ size: el.data.size, label: el.data.label, ...(el.data.w ? { w: el.data.w, h: el.data.h } : {}) });
            existing.classes(el.classes as string);
          }
          continue;
        }
        // New nodes rise out of where their universe was, so expanding feels like opening it.
        if (el.group === "nodes" && !first) {
          const origin = before.get(el.data.universe);
          if (origin) el.position = { ...origin };
        }
        cy.add(el);
      }
    });
    const target = new Map(nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
    if (first) {
      cy.nodes().positions((n) => target.get(n.id())!);
      const sel = selectedRef.current ? cy.getElementById(selectedRef.current) : null;
      // The previous viewing position, if it was saved for this arrangement on a similar screen.
      let restored = false;
      if (!sel?.nonempty() && restoreView) {
        try {
          const v = JSON.parse(localStorage.getItem(MAP_VIEW_KEY) ?? "null");
          const near = (a: number, b: number) => Math.abs(a - b) / Math.max(b, 1) < 0.15;
          if (v && v.key === viewKey && near(v.w, cy.width()) && near(v.h, cy.height())) {
            cy.viewport({ zoom: v.zoom, pan: v.pan });
            restored = true;
            loader.done("viewport", "restored");
          } else loader.skip("viewport", "the saved view does not fit this screen");
        } catch {
          loader.skip("viewport", "no saved view");
        }
      }
      if (!restored)
        frame(
          sel?.nonempty() ? sel.closedNeighborhood().nodes() : cy.nodes(".galaxy, .cluster"),
          sel?.nonempty() ? 1.2 : 1.6,
          0,
        );
      setReady(true);
      onReady?.();
    } else {
      cy.layout({
        name: "preset",
        positions: (n: NodeSingular) => target.get(n.id())!,
        animate: true,
        animationDuration: 650,
        animationEasing: "ease-in-out-cubic",
        fit: false,
      } as cytoscape.LayoutOptions).run();
      const u = pendingFocus.current;
      if (u) {
        pendingFocus.current = null;
        setTimeout(() => {
          const g = cy.getElementById(galaxyId(u));
          if (g.nonempty()) frame(g, 1.4, 500);
        }, 680);
      }
    }
    setTip(null);
    // Colours, images and highlighting are synced by their own effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => cy.nodes().forEach((n) => void n.data("color", colors[n.id()] ?? "#888")));
  }, [colors, nodes]);

  // ---- Poster / icon / compact view: only images and classes change, never positions.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() =>
      cy.nodes(".project, .cluster, .character").forEach((n) => {
        const id = n.id();
        const poster = images[id];
        const glyph = glyphs[id];
        n.removeClass("poster glyph compact");
        if (view === "compact") {
          n.addClass("compact");
          n.removeData("image");
        } else if (view === "poster" && poster && n.data("kind") !== "cluster") {
          n.addClass("poster");
          n.data("image", upgraded.current.has(id) && fullImages?.[id] ? fullImages[id] : poster);
        } else if (glyph) {
          n.addClass("glyph");
          n.data("image", glyph);
        }
      }),
    );
  }, [view, images, fullImages, glyphs, nodes]);

  // ---- Filters, selection and highlighting are class changes only.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass("filtered dim lit selected picked");
      cy.nodes().forEach((n) => void (hidden.has(n.id()) && n.addClass("filtered")));
      cy.edges().forEach((e) => {
        const endpointHidden = e.source().hasClass("filtered") || e.target().hasClass("filtered");
        // Bridges summarise many connection types, so only the cross-universe toggle hides them.
        const off =
          e.data("type") === "bridge"
            ? !showCross || endpointHidden
            : hiddenEdgeTypes.has(e.data("type")) ||
              hiddenEdgeTypes.has(e.data("evidence")) ||
              (!showCross && e.data("cross")) ||
              endpointHidden;
        if (off) e.addClass("filtered");
      });
      // Keep a lit node's universe boundary visible too.
      const withGalaxies = (c: cytoscape.Collection) =>
        c.union(cy.nodes(".galaxy").filter((g) => c.nodes().some((n) => n.data("universe") === g.data("universe"))));

      const sel = selected ? cy.getElementById(selected) : null;
      const edge = selectedEdge ? cy.getElementById(selectedEdge) : null;
      if (sel?.nonempty()) {
        const hood = sel.closedNeighborhood().not(".filtered").not(".bridge");
        cy.elements().not(withGalaxies(hood)).addClass("dim");
        hood.addClass("lit");
        sel.addClass("selected");
      } else if (edge?.nonempty()) {
        let lit = edge.union(edge.connectedNodes());
        if (edge.data("type") === "bridge") {
          // A bridge lights every cross-universe connection it stands for.
          const ids = new Set((lookups.current.edgeById.get(edge.id())?.links ?? []).map(String));
          const members = cy.edges().filter((e) => {
            const ge = lookups.current.edgeById.get(e.id());
            return !!ge && ge.type !== "bridge" && ge.links.some((i) => ids.has(String(i)));
          });
          lit = lit.union(members).union(members.connectedNodes());
        }
        cy.elements().not(withGalaxies(lit)).addClass("dim");
        lit.addClass("lit");
        edge.addClass("picked");
      } else if (highlight) {
        const litNodes = cy.nodes().filter((n) => highlight.has(n.id()));
        const between = litNodes.edgesWith(litNodes).not(".bridge");
        cy.elements().not(withGalaxies(litNodes)).not(between).addClass("dim");
        litNodes.addClass("lit");
        between.addClass("lit");
      }
    });
    flowRef.current();
  }, [hidden, hiddenEdgeTypes, showCross, selected, selectedEdge, highlight, nodes, edges]);

  // Tracing a character moves the camera to their appearances.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !highlight || cy.elements().empty()) return;
    const t = setTimeout(
      () =>
        frameRef.current(
          cy.nodes().filter((n) => highlight.has(n.id())),
          1.1,
        ),
      120,
    );
    return () => clearTimeout(t);
  }, [highlight]);

  const focus = (id: string) => frame(cyRef.current?.getElementById(id).closedNeighborhood().nodes(), 1.2);
  const focusUniverse = (u: string) => {
    const cy = cyRef.current;
    if (!cy) return;
    const g = cy.getElementById(galaxyId(u));
    frame(g.nonempty() ? g : cy.getElementById(`cluster:${u}`), 1.4, 650);
  };
  const fit = () => frame(cyRef.current?.nodes(":visible"));
  useImperativeHandle(ref, () => ({ focus, focusUniverse, fit }));

  const zoom = (factor: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.animate(
      { zoom: { level: cy.zoom() * factor, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } },
      { duration: 200 },
    );
  };
  const resetLayout = () => {
    const cy = cyRef.current;
    if (!cy) return;
    const target = new Map(nodes.map((n) => [n.id, n]));
    cy.batch(() => cy.nodes(".galaxy").forEach((g) => void g.data("size", target.get(g.id())?.size)));
    cy.layout({
      name: "preset",
      positions: (n: NodeSingular) => target.get(n.id())!,
      animate: true,
      animationDuration: 600,
      fit: false,
    } as cytoscape.LayoutOptions).run();
  };

  // Touches that start on name tags never reach the map engine, so pan and pinch are handled here:
  // one finger pans, two fingers zoom around their midpoint. A tap still presses the tag; a touch
  // that moved does not. Mixed touches (one finger on the map) are left to Cytoscape.
  const gesture = useRef<{ fingers: number; d0: number; z0: number; mid: { x: number; y: number }; last: { x: number; y: number }; moved: boolean } | null>(null);
  const suppressClick = useRef(0);
  const local = (t: React.Touch) => {
    const r = container.current!.getBoundingClientRect();
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  };
  const overlayTouch = {
    start: (e: React.TouchEvent) => {
      const cy = cyRef.current;
      const all = Array.from(e.touches);
      if (!cy || !all.every((t) => (t.target as Node) && e.currentTarget.contains(t.target as Node))) return void (gesture.current = null);
      const pts = all.map(local);
      const mid = pts.length > 1 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0];
      gesture.current = { fingers: pts.length, d0: pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0, z0: cy.zoom(), mid, last: mid, moved: gesture.current?.moved ?? false };
    },
    move: (e: React.TouchEvent) => {
      const g = gesture.current;
      const cy = cyRef.current;
      if (!g || !cy) return;
      const pts = Array.from(e.touches).map(local);
      if (pts.length >= 2 && g.fingers >= 2) {
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        cy.zoom({ level: Math.min(cy.maxZoom(), Math.max(cy.minZoom(), (g.z0 * d) / Math.max(g.d0, 1))), renderedPosition: mid });
        cy.panBy({ x: mid.x - g.last.x, y: mid.y - g.last.y });
        g.last = mid;
        g.moved = true;
      } else if (pts.length === 1) {
        const dx = pts[0].x - g.last.x;
        const dy = pts[0].y - g.last.y;
        if (!g.moved && Math.hypot(pts[0].x - g.mid.x, pts[0].y - g.mid.y) < 8) return;
        cy.panBy({ x: dx, y: dy });
        g.last = pts[0];
        g.moved = true;
      }
    },
    end: (e: React.TouchEvent) => {
      const g = gesture.current;
      if (!g) return;
      if (e.touches.length) {
        // A finger lifted mid-pinch: continue as a one-finger pan from where the other finger is.
        const p = local(e.touches[0]);
        gesture.current = { ...g, fingers: e.touches.length, last: p, mid: p };
        return;
      }
      if (g.moved) suppressClick.current = performance.now();
      gesture.current = null;
    },
    click: (e: React.MouseEvent) => {
      if (performance.now() - suppressClick.current < 400) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };

  return (
    // Gestures inside the map belong to the map: a pinch that lands on a name tag zooms the graph's
    // area rather than the whole page. Browser zoom stays available everywhere outside the map.
    <div className="absolute inset-0 touch-none">
      <div
        ref={container}
        data-lenis-prevent
        data-testid="graph-canvas"
        data-ready={ready}
        role="application"
        aria-label="Interactive map of the Marvel multiverse. Use the search box and filters beside the map to select a project with the keyboard."
        className="size-full cursor-grab active:cursor-grabbing"
      />
      <div
        className="pointer-events-none absolute inset-0 z-[5] overflow-hidden"
        aria-label="Universes"
        role="group"
        onTouchStart={overlayTouch.start}
        onTouchMove={overlayTouch.move}
        onTouchEnd={overlayTouch.end}
        onTouchCancel={overlayTouch.end}
        onClickCapture={overlayTouch.click}
      >
        {tags.map((t) => {
          const u = universes[t.u];
          const count = nodeById.get(galaxyId(t.u))?.count ?? 0;
          // Level of detail: compact tags (colour dot and count) where a full name has no room;
          // zooming in gives every universe its full tag. Very small galaxies drop the Earth number.
          const tiny = t.w < 24 || t.compact;
          const name = `${u?.earth ? `${u.earth}, ` : ""}${u?.name}`;
          return (
            <div
              key={t.u}
              data-testid="universe-tag"
              data-compact={t.compact || undefined}
              className="border-line pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center overflow-hidden rounded-full border bg-raised/90 text-[11px] font-semibold shadow-[0_4px_20px_rgb(0_0_0/0.5)] backdrop-blur transition-opacity"
              style={{ left: t.x, top: t.y, borderColor: `${u?.color}88`, opacity: t.dim ? 0.4 : 1 }}
            >
              <button
                onClick={() => focusUniverse(t.u)}
                title={`Zoom to ${u?.earth ? `${u.earth} · ` : ""}${u?.name} (${count} projects)`}
                aria-label={`Zoom to ${name}, ${count} projects`}
                className="flex max-w-[13rem] items-center gap-1.5 py-1 pr-2 pl-2.5 hover:bg-white/5 pointer-coarse:min-h-11"
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: u?.color }} />
                {!tiny && u?.earth && <span className="shrink-0 font-mono text-[10px] tracking-wide whitespace-nowrap text-white/80">{u.earth}</span>}
                {!tiny && (
                  <span className="truncate" style={{ color: u?.color }}>
                    {u?.name}
                  </span>
                )}
                <span className="text-dim tabular-nums">{count}</span>
              </button>
              {!t.compact && (
                <button
                  onClick={() => handlers.current.onToggleUniverse(t.u)}
                  title="Fold into one node"
                  aria-label={`Fold ${u?.name} into one node`}
                  className="text-dim hover:text-fg hidden border-l border-white/10 py-1 pr-2 pl-1.5 hover:bg-white/5 sm:block pointer-coarse:!hidden"
                >
                  <Minimize2 className="size-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {tip && <Tooltip tip={tip} universes={universes} />}
      <div
        data-graph-chrome
        className="glass absolute right-3 bottom-3 z-10 flex flex-col overflow-hidden transition-[right] duration-300 sm:right-4 sm:bottom-4"
        // Slide clear of an open side panel instead of hiding under it.
        style={insets.right ? { right: insets.right + 16 } : undefined}
      >
        <ControlButton label="Zoom in" onClick={() => zoom(1.35)}>
          <Plus className="size-4" />
        </ControlButton>
        <ControlButton label="Zoom out" onClick={() => zoom(1 / 1.35)}>
          <Minus className="size-4" />
        </ControlButton>
        <ControlButton label="Fit everything" onClick={() => fit()}>
          <Maximize className="size-4" />
        </ControlButton>
        <ControlButton label="Reset layout" onClick={resetLayout}>
          <RefreshCw className="size-4" />
        </ControlButton>
      </div>
    </div>
  );
}

function Tooltip({
  tip,
  universes,
}: {
  tip:
    | { kind: "node"; x: number; y: number; node: GraphNode }
    | { kind: "edge"; x: number; y: number; edge: GraphEdge }
    | { kind: "galaxy"; x: number; y: number; node: GraphNode };
  universes: Record<string, UniverseMeta>;
}) {
  const cls =
    "glass pointer-events-none absolute z-20 w-max max-w-64 -translate-x-1/2 -translate-y-[calc(100%+12px)] px-3 py-2";
  if (tip.kind === "edge") {
    const e = tip.edge;
    return (
      <div className={cls} style={{ left: tip.x, top: tip.y }}>
        <p className="eyebrow mb-1">
          {e.type === "bridge"
            ? "Cross-universe bridge"
            : e.type === "lineage"
              ? `${LINEAGE_STYLE[e.relation!].label} · ${CONFIDENCE_LABEL[e.confidence]}`
              : `${CONNECTION_LABEL[e.type as keyof typeof CONNECTION_LABEL]} · ${CONFIDENCE_LABEL[e.confidence]}`}
        </p>
        <p className="text-fg text-xs leading-snug">{e.note}</p>
        {e.type !== "lineage" && <p className="text-dim mt-1 text-[10px]">Click for the full explanation</p>}
      </div>
    );
  }
  const n = tip.node;
  const u = universes[n.universe];
  if (tip.kind === "galaxy")
    return (
      <div className={cls} style={{ left: tip.x, top: tip.y }}>
        <p className="text-sm font-semibold" style={{ color: u?.color }}>
          {u?.earth ? `${u.earth} · ` : ""}
          {u?.name}
        </p>
        <p className="text-dim text-[11px]">
          {u?.earth ? u.tagline : "Earth designation not officially confirmed"} · {n.count} projects
        </p>
        <p className="text-muted mt-1 text-[11px] leading-snug">
          Drag to move · double-click to zoom in · click the name tag or ring to fold
        </p>
      </div>
    );
  return (
    <div className={cls} style={{ left: tip.x, top: tip.y }}>
      <p className="text-sm leading-snug font-semibold">{n.kind === "cluster" ? `${n.label} (folded)` : n.label}</p>
      {n.kind === "project" && (
        <>
          <p className="text-muted mt-0.5 text-[11px]">
            {n.upcoming ? "Upcoming · " : ""}
            {TYPE_LABEL[n.type!]} · {n.year ?? "TBA"}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px]">
            <span className="size-2 rounded-full" style={{ background: u?.color }} />
            <span className="text-muted">{u?.name}</span>
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px]">
            <span className="size-2 rounded-full" style={{ background: CONTINUITY_COLOR[n.continuity!] }} />
            <span style={{ color: CONTINUITY_COLOR[n.continuity!] }}>{CONTINUITY_LABEL[n.continuity!]}</span>
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px]">
            <span className="size-2 rounded-full" style={{ background: CONFIDENCE_COLOR[n.confidence!] }} />
            <span style={{ color: CONFIDENCE_COLOR[n.confidence!] }}>{CONFIDENCE_LABEL[n.confidence!]}</span>
            <span className="text-dim">·</span>
            <span style={{ color: STATUS_COLOR[n.status!] }}>{STATUS_LABEL[n.status!]}</span>
          </p>
        </>
      )}
      {n.kind === "cluster" && <p className="text-muted mt-0.5 text-[11px]">{n.count} titles · click to unfold</p>}
      {n.kind === "character" && <p className="text-muted mt-0.5 text-[11px]">Character · {u?.name}</p>}
    </div>
  );
}
