"use client";

import {
  ArrowRight,
  Clock,
  Focus,
  Info,
  Image as ImageIcon,
  Layers,
  ListTree,
  Search,
  Shapes,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { UpcomingWidget } from "@/components/upcoming-widget";
import type { UpcomingRelease } from "@/lib/upcoming-releases";
import { CanonBadge, ConfidenceTag, ConnectionTag, SourceLink, StatusBadge } from "@/components/bits";
import { SIDEBAR_INSET, SidebarHandle, sidebarClass, SpaceBackdrop } from "@/components/canvas-chrome";
import { EarthInline } from "@/components/designation";
import { activeFilterCount, FilterPanel } from "@/components/filter-panel";
import { Poster } from "@/components/poster";
import {
  byRelease,
  arcsOf,
  CONFIDENCE_COLOR,
  CONFIDENCE_DEFINITION,
  CONTINUITY_COLOR,
  seriesProgress,
  CONNECTION_COLOR,
  CONNECTION_LABEL,
  filterProjects,
  formatDate,
  indexOf,
  relations,
  TIER_LABEL,
  TYPE_LABEL,
  watchOrder,
  type Filters,
  type Linked,
} from "@/lib/derive";
import { selectableUniverses, universeLabel } from "@/lib/designations";
import { characterGlyph, universeGlyph } from "@/lib/glyphs";
import { buildGraph, characterNodeId, clusterId, DEFAULT_COLLAPSED, LINEAGE_STYLE, type GraphEdge, type GraphLayout } from "@/lib/graph";
import { CONNECTION_TYPES, isOfficial, type Dataset } from "@/lib/schema";
import { useSidebar } from "@/lib/use-sidebar";
import { isTitleCard, portraitSrc, posterSrc } from "@/lib/artwork";
import { cn } from "@/lib/utils";
import { MAP_VIEW_KEY, type LayoutShape } from "@/lib/graph";
import { loader } from "@/lib/loader";
import type { GraphPreview } from "@/lib/graph-preview";
import type { GraphHandle, ViewMode } from "./graph-canvas";
import { OverviewPreview } from "./overview-preview";

/** "tall" on portrait screens narrower than a desktop: the graph layout and preview follow it. */
const TALL_QUERY = "(orientation: portrait) and (max-width: 1023px)";
const subscribeShape = (fn: () => void) => {
  const m = window.matchMedia(TALL_QUERY);
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
};
const readShape = (): LayoutShape => (window.matchMedia(TALL_QUERY).matches ? "tall" : "wide");

// The graph library touches the DOM, so it is loaded on the client only, after first paint.
// While it loads, the server-drawn overview (OverviewPreview) stands in for it. If the download
// fails, the page keeps working: the overview stays, and the map area offers a retry.
const ENGINE_FAILED = "The map engine could not be downloaded. Check the connection and retry.";
const loadGraphCanvas = () =>
  import("./graph-canvas").catch(() => {
    loader.fail("renderer", ENGINE_FAILED);
    return { default: GraphUnavailable as unknown as typeof import("./graph-canvas").default };
  });
const GraphCanvas = dynamic(loadGraphCanvas, {
  ssr: false,
  loading: () => (
    <p className="eyebrow absolute right-4 bottom-16 z-10" role="status">
      Loading the interactive map…
    </p>
  ),
});
// Start fetching the graph library as soon as this module runs, rather than at first render.
if (typeof window !== "undefined") void loadGraphCanvas();

function GraphUnavailable() {
  return (
    <div className="absolute inset-x-4 bottom-20 z-10 flex justify-center" role="alert">
      <div className="glass flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
        <span className="text-muted">{ENGINE_FAILED}</span>
        <button type="button" className="chip" data-active="true" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    </div>
  );
}

/** How many poster thumbnails of the opening view the loading screen waits for (at most 2.5 s). */
const ESSENTIAL_THUMBS = 40;

const subscribeResize = (fn: () => void) => {
  window.addEventListener("resize", fn);
  return () => window.removeEventListener("resize", fn);
};


const VIEWS: { id: ViewMode; label: string; icon: typeof ImageIcon }[] = [
  { id: "poster", label: "Posters", icon: ImageIcon },
  { id: "icon", label: "Icons", icon: Shapes },
  { id: "compact", label: "Compact", icon: ListTree },
];

export function UniverseExplorer({
  data,
  initialFocus,
  initialCharacter,
  initialUniverse,
  preview,
  upcoming = [],
}: {
  data: Dataset;
  /** Announced, unreleased projects for the countdown widget (same records as the Upcoming page). */
  upcoming?: UpcomingRelease[];
  /** Server-computed overview of the default map, drawn until the interactive graph is ready. */
  preview?: { wide: GraphPreview; tall: GraphPreview };
  initialFocus?: string;
  initialCharacter?: string;
  /** Opens with only this universe shown (?universe= or ?earth=). */
  initialUniverse?: string;
}) {
  const ix = useMemo(() => indexOf(data), [data]);
  const graphRef = useRef<GraphHandle>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [colorBy, setColorBy] = useState<"universe" | "canon">("universe");
  const [view, setView] = useState<ViewMode>("poster");
  const [showCharacters, setShowCharacters] = useState(false);
  const [showCross, setShowCross] = useState(true);
  const [isolate, setIsolate] = useState<string | null>(
    initialUniverse && data.universes.some((u) => u.id === initialUniverse) ? initialUniverse : null,
  );
  const [collapsed, setCollapsed] = useState<string[]>(() => {
    const u = initialFocus ? ix.project.get(initialFocus)?.universe : undefined;
    const chars = initialCharacter ? (ix.character.get(initialCharacter)?.appearances ?? []) : [];
    const open = new Set([u, initialUniverse, ...chars.map((id) => ix.project.get(id)?.universe)]);
    return DEFAULT_COLLAPSED.filter((c) => !open.has(c));
  });
  const [offTypes, setOffTypes] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(
    initialFocus && ix.project.has(initialFocus) ? initialFocus : null,
  );
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);
  const [character, setCharacter] = useState<string | null>(
    initialCharacter && ix.character.has(initialCharacter) ? initialCharacter : null,
  );
  const [railOpen, setRailOpen] = useState(false);
  const [graphReady, setGraphReady] = useState(false);
  // Closes the poster-preload task shortly after the map has drawn (set by the initial-load effect).
  const thumbsDeadline = useRef<() => void>(() => {});
  const [sidebarOpen, setSidebarOpen] = useSidebar();
  const [legendPref, setLegendPref] = useState<boolean | null>(null);
  const [query, setQuery] = useState("");

  const uni = useMemo(() => new Map(data.universes.map((u) => [u.id, u])), [data]);
  const uniMeta = useMemo(
    () =>
      Object.fromEntries(
        data.universes.map((u) => [u.id, { name: u.name, earth: u.earth.primary?.number ?? null, tagline: u.tagline, color: u.color }]),
      ),
    [data],
  );
  const [layout, setLayout] = useState<GraphLayout>("galaxy");
  // Switching layout moves every universe, so frame the whole map once the move has settled.
  const firstLayout = useRef(true);
  useEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false;
      return;
    }
    const t = setTimeout(() => graphRef.current?.fit(), 720);
    return () => clearTimeout(t);
  }, [layout]);
  // Portrait phones and tablets get a taller arrangement instead of a shrunken desktop one.
  const shape = useSyncExternalStore(subscribeShape, readShape, () => "wide" as const);
  const graph = useMemo(() => buildGraph(data, { collapsed, showCharacters, layout, shape }), [data, collapsed, showCharacters, layout, shape]);
  // Identifies the arrangement a saved viewport belongs to; a different one is never restored.
  const viewKey = `${layout}|${shape}|${showCharacters}|${collapsed.join(",")}`;
  const restoreView = !initialFocus && !initialCharacter && !initialUniverse;

  // Initial load: report the real work to the loading screen (src/lib/loader.ts).
  useEffect(() => {
    loader.register("universes", "Loading universe records", "data");
    loader.register("projects", "Loading project records", "data");
    loader.register("characters", "Loading character database", "data");
    loader.register("clusters", "Mapping universe clusters", "graph");
    loader.register("relationships", "Calculating relationships", "graph");
    loader.register("renderer", "Preparing graph visualization", "graph");
    loader.register("thumbs", "Loading essential poster thumbnails", "graph");
    let saved = false;
    try {
      saved = restoreView && !!localStorage.getItem(MAP_VIEW_KEY);
    } catch {}
    if (saved) loader.register("viewport", "Restoring previous viewing position", "final");
    loader.register("interface", "Preparing interface", "final");
    // The records arrive with the page and are indexed, and the map laid out, while it hydrates.
    loader.done("universes", `${selectableUniverses(data).length} universes`);
    loader.done("projects", `${data.projects.length} projects`);
    loader.done("characters", `${data.characters.length} characters`);
    loader.done("clusters", `${graph.nodes.filter((n) => n.kind === "galaxy" || n.kind === "cluster").length} clusters`);
    loader.done("relationships", `${graph.edges.filter((e) => e.type !== "bridge" && e.type !== "lineage").length} links`);
    // Posters in the opening view: the Sacred Timeline and major crossovers first. Others load later.
    const essential = graph.nodes
      .filter((n) => n.kind === "project")
      .sort((a, b) => Number(b.universe === "earth-616") - Number(a.universe === "earth-616") || b.size - a.size)
      .map((n) => posterSrc(n.id, "thumb"))
      .filter((src): src is string => !!src)
      .slice(0, ESSENTIAL_THUMBS);
    const decode = (src: string) =>
      new Promise<boolean>((ok) => {
        const img = new Image();
        img.onload = () => ok(true);
        img.onerror = () => ok(false);
        img.src = src;
      });
    // Start after the graph engine has downloaded, so posters never compete with it for bandwidth
    // (on slow connections that delayed the map); they then warm the cache for its first frame.
    // Posters never hold the site back: the task closes when they are all in, 2.5 s after the engine
    // arrives, or as soon as the map has drawn (its posters then fade in), whichever comes first.
    let ready = 0;
    const finish = (all: boolean) =>
      loader.done("thumbs", all ? `${ready} ready` : `${ready} of ${essential.length}, rest later`);
    thumbsDeadline.current = () => finish(ready === essential.length);
    void loadGraphCanvas().then(() => {
      Promise.all(essential.map((src) => decode(src).then((v) => (v && ready++, v)))).then(() => finish(true));
      setTimeout(() => finish(false), 2500);
    });
    // Runs once, on the first load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Rotating the device rebuilds the arrangement; frame the whole map once it has settled.
  const firstShape = useRef(true);
  useEffect(() => {
    if (firstShape.current) {
      firstShape.current = false;
      return;
    }
    const t = setTimeout(() => graphRef.current?.fit(), 720);
    return () => clearTimeout(t);
  }, [shape]);
  const uColors = useMemo(() => Object.fromEntries(data.universes.map((u) => [u.id, u.color])), [data]);

  const colors = useMemo(() => {
    const out: Record<string, string> = {};
    for (const n of graph.nodes)
      out[n.id] =
        colorBy === "canon" && n.continuity
          ? CONTINUITY_COLOR[n.continuity]
          : n.kind === "character"
            ? "#e4e4ea"
            : n.kind === "junction"
              ? n.junction === "crossover"
                ? "#a78bfa"
                : "#fb923c"
              : n.kind === "caption"
                ? "#8b8b99"
                : (uni.get(n.universe)?.color ?? "#888");
    return out;
  }, [graph, colorBy, uni]);

  const { images, fullImages, glyphs } = useMemo(() => {
    const images: Record<string, string> = {};
    const fullImages: Record<string, string> = {};
    const glyphs: Record<string, string> = {};
    for (const n of graph.nodes) {
      const color = uni.get(n.universe)?.color ?? "#888";
      if (n.kind === "project") {
        // Verified artwork from the shared library (src/lib/artwork.ts). The map draws 96px
        // thumbnails; full posters replace them when zoomed in. Title cards keep their fitted
        // square thumbnail, since a round node would crop the logo.
        const thumb = posterSrc(n.id, "thumb");
        if (thumb) {
          images[n.id] = thumb;
          if (!isTitleCard(n.id)) fullImages[n.id] = posterSrc(n.id)!;
        }
        glyphs[n.id] = universeGlyph(n.universe, color);
      } else if (n.kind === "cluster") {
        glyphs[n.id] = universeGlyph(n.universe, color);
      } else if (n.kind === "character") {
        const actor = ix.character.get(n.ref!)!.actors[0].replace(/\s*\(.*\)$/, "");
        const thumb = portraitSrc(actor, "thumb");
        if (thumb) {
          images[n.id] = thumb;
          fullImages[n.id] = portraitSrc(actor)!;
        }
        glyphs[n.id] = characterGlyph("#e4e4ea");
      }
    }
    return { images, fullImages, glyphs };
  }, [graph, uni, ix]);

  const visible = useMemo(() => new Set(filterProjects(data, filters).map((p) => p.id)), [data, filters]);
  const hidden = useMemo(() => {
    const out = new Set<string>();
    // A universe is shown when it has a visible project, or when it holds no projects by design (an
    // alternate reality known only from another film) and isn't excluded by focus mode.
    const universeShown = (u: string) =>
      (!isolate || isolate === u) &&
      (data.projects.some((p) => p.universe === u && visible.has(p.id)) || !data.projects.some((p) => p.universe === u));
    const membersOf = (g: string) => data.universes.filter((u) => u.group === g).map((u) => u.id);
    for (const n of graph.nodes) {
      if (n.kind === "franchise") {
        // The frame stays while any of its continuities is shown (focus mode on one of them hides it).
        if (isolate || !membersOf(n.universe).some((u) => data.projects.some((p) => p.universe === u && visible.has(p.id)))) out.add(n.id);
        continue;
      }
      if (n.kind === "orbit") {
        if (isolate) out.add(n.id);
        continue;
      }
      if (n.kind === "junction") {
        if (isolate || !universeShown(n.universe) || (n.ref && !visible.has(n.ref))) out.add(n.id);
        continue;
      }
      if (isolate && n.universe !== isolate && n.kind !== "character") out.add(n.id);
      if (n.kind === "project" && !visible.has(n.id)) out.add(n.id);
      if ((n.kind === "cluster" || n.kind === "galaxy" || n.kind === "caption") && !universeShown(n.universe)) out.add(n.id);
      if (n.kind === "character") {
        const c = ix.character.get(n.ref!)!;
        if (!c.appearances.some((a) => visible.has(a) && (!isolate || ix.project.get(a)!.universe === isolate)))
          out.add(n.id);
      }
    }
    return out;
  }, [graph, visible, data, ix, isolate]);
  const shownCount = useMemo(
    () => data.projects.filter((p) => visible.has(p.id) && (!isolate || p.universe === isolate)).length,
    [data, visible, isolate],
  );

  const highlight = useMemo(() => {
    const c = character ? ix.character.get(character) : null;
    if (!c) return null;
    const set = new Set<string>([characterNodeId(c.id)]);
    for (const id of [...c.appearances, ...c.upcoming.map(([u]) => u)]) {
      const p = ix.project.get(id)!;
      set.add(collapsed.includes(p.universe) ? clusterId(p.universe) : id);
    }
    return set;
  }, [character, ix, collapsed]);

  const releaseOrder = useMemo(
    () =>
      data.projects
        .filter((p) => p.status === "released")
        .sort(byRelease)
        .map((p) => p.id),
    [data],
  );
  const chronoOrder = useMemo(() => watchOrder(data, "chronological").map((p) => p.id), [data]);

  const syncUrl = (focus: string | null, char: string | null) => {
    const params = new URLSearchParams();
    if (focus) params.set("focus", focus);
    if (char) params.set("character", char);
    window.history.replaceState(null, "", params.size ? `/?${params}` : "/");
  };

  const select = (id: string | null) => {
    if (id?.startsWith("cluster:")) {
      setCollapsed((c) => c.filter((u) => clusterId(u) !== id));
      return;
    }
    if (id?.startsWith("character:")) {
      const cid = id.slice("character:".length);
      setCharacter(cid);
      setSelected(null);
      setSelectedEdge(null);
      syncUrl(null, cid);
      return;
    }
    setSelected(id);
    syncUrl(id, id ? null : character);
    if (id) {
      setCharacter(null);
      setSelectedEdge(null);
      // Next tick, once the detail panel's inset is known, frame the node and its connections.
      setTimeout(() => graphRef.current?.focus(id), 60);
    }
  };

  const toggleUniverse = (u: string) => {
    const open = !collapsed.includes(u);
    setCollapsed((c) => (open ? [...c, u] : c.filter((x) => x !== u)));
    if (open && project?.universe === u) select(null);
    setSelectedEdge(null);
  };

  const isolateUniverse = (u: string | null) => {
    setIsolate(u);
    setSelectedEdge(null);
    if (u) {
      setCollapsed((c) => c.filter((x) => x !== u));
      if (project && project.universe !== u) select(null);
      setTimeout(() => graphRef.current?.focusUniverse(u), 750);
    } else setTimeout(() => graphRef.current?.fit(), 60);
  };

  const goTo = (id: string) => {
    const p = ix.project.get(id);
    if (!p) return;
    if (collapsed.includes(p.universe)) setCollapsed((c) => c.filter((u) => u !== p.universe));
    if (isolate && isolate !== p.universe) setIsolate(null);
    select(id);
    setQuery("");
    setRailOpen(false);
    // A just-expanded node needs a moment to exist before the camera can find it.
    setTimeout(() => graphRef.current?.focus(id), 800);
  };

  // Escape closes whichever side panel is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setSelectedEdge(null);
      setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q.length < 2 ? [] : data.projects.filter((p) => p.title.toLowerCase().includes(q)).slice(0, 8);
  }, [query, data]);

  const project = selected ? ix.project.get(selected) : undefined;
  // Floating panels cover part of the canvas on wide screens; tell the camera to avoid them.
  const wide = useSyncExternalStore(
    subscribeResize,
    () => window.innerWidth,
    () => 1440,
  );
  const panelOpen = !!project || !!selectedEdge;
  const legendOpen = legendPref ?? false;
  const narrow = wide < 640;
  const sheetDrag = useDragControls();
  const insets = useMemo(
    () => ({
      left: wide >= 1024 && sidebarOpen ? SIDEBAR_INSET : 0,
      right: panelOpen && wide >= 640 ? 384 : 0,
      top: 84,
      bottom: panelOpen && wide < 640 ? window.innerHeight * 0.55 : 56,
    }),
    [wide, panelOpen, sidebarOpen],
  );
  // Content that sits beside the sidebar moves with it on wide screens.
  const besideRail = sidebarOpen ? "lg:left-[21.5rem]" : "lg:left-4";
  const char = character ? ix.character.get(character) : undefined;
  const count = activeFilterCount(filters);

  return (
    <div data-graph-root className="relative flex-1 overflow-hidden" style={{ minHeight: "calc(100dvh - 3.5rem)" }}>
      <SpaceBackdrop />
      {preview && !graphReady && (
        <>
          <OverviewPreview preview={preview.wide} className="[@media(orientation:portrait)_and_(max-width:1023px)]:hidden" colors={uColors} insets={insets} hidden={graphReady} />
          <OverviewPreview preview={preview.tall} className="hidden [@media(orientation:portrait)_and_(max-width:1023px)]:block" colors={uColors} insets={insets} hidden={graphReady} />
        </>
      )}
      <GraphCanvas
        ref={graphRef}
        nodes={graph.nodes}
        edges={graph.edges}
        colors={colors}
        universes={uniMeta}
        images={images}
        fullImages={fullImages}
        glyphs={glyphs}
        view={view}
        hidden={hidden}
        hiddenEdgeTypes={offTypes}
        showCross={showCross}
        selected={selected}
        selectedEdge={selectedEdge?.id ?? null}
        highlight={highlight}
        onSelect={select}
        onSelectEdge={(e) => {
          setSelectedEdge(e);
          if (e) {
            setSelected(null);
            setCharacter(null);
          }
        }}
        onToggleUniverse={toggleUniverse}
        onReady={() => {
          setGraphReady(true);
          loader.done("renderer", "map drawn");
          loader.done("interface");
          thumbsDeadline.current();
        }}
        viewKey={viewKey}
        restoreView={restoreView}
        insets={insets}
      />

      {/* Upcoming releases: optional, collapsible, and out of the way while a panel is open. */}
      <UpcomingWidget items={upcoming} obscured={!!(project || selectedEdge || char || railOpen)} />

      {/* Phones: a soft fade behind the title keeps it legible over whatever the map shows there. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[9] h-28 bg-[linear-gradient(180deg,rgb(9_10_15/0.92)_35%,transparent)] sm:hidden" />
      {/* Title */}
      <div className={cn("pointer-events-none absolute top-3 left-4 z-10 max-w-[calc(100%-2rem)] transition-[left] duration-300 sm:top-4 sm:max-w-[70vw]", besideRail)}>
        <h1 className="display text-[clamp(1.3rem,6.4vw,1.6rem)] leading-tight sm:text-4xl">
          The Marvel <span className="text-accent">Multiverse</span>, mapped
        </h1>
        <p className="text-muted mt-0.5 text-[11px] sm:mt-1 sm:text-sm">
          {shownCount} of {data.projects.length} projects · {selectableUniverses(data).length} universes ·{" "}
          {data.connections.length} connections
        </p>
      </div>

      {/* Focus-mode banner */}
      {isolate && (
        <div className={cn("glass absolute top-24 left-4 z-10 flex items-center gap-3 px-3 py-2 text-sm transition-[left] duration-300 lg:top-[5.5rem]", besideRail)}>
          <Focus className="size-4" style={{ color: uni.get(isolate)!.color }} />
          <span>
            Only <strong>{uni.get(isolate)!.name}</strong>
          </span>
          <button className="chip" onClick={() => isolateUniverse(null)}>
            Show all universes
          </button>
        </div>
      )}

      {/* Bottom-left: mobile controls and the legend */}
      <div data-graph-chrome className={cn("absolute bottom-3 left-3 z-20 flex max-w-[calc(100%-5rem)] items-end gap-2 transition-[left] duration-300 lg:bottom-4 lg:max-w-none", besideRail)}>
        <button onClick={() => setRailOpen(true)} aria-controls="graph-controls" aria-expanded={railOpen} className="glass flex min-h-11 items-center gap-2 px-3.5 py-2 text-sm lg:hidden">
          <SlidersHorizontal className="size-4" /> Search &amp; filters
          {count > 0 && <span className="bg-accent rounded-full px-1.5 text-[11px]">{count}</span>}
        </button>
        {legendOpen ? (
          <Legend onClose={() => setLegendPref(false)} />
        ) : (
          <button
            onClick={() => setLegendPref(true)}
            className="glass flex items-center gap-2 px-3 py-2 text-sm pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            aria-expanded={false}
            aria-label="Legend"
          >
            <Info className="size-4" /> <span className="max-[379px]:sr-only">Legend</span>
          </button>
        )}
      </div>

      {/* Control rail: a drawer on narrow screens, a collapsible column on wide ones */}
      <SidebarHandle open={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} controls="graph-controls" />
      <aside
        id="graph-controls"
        aria-label="Graph controls"
        data-lenis-prevent
        inert={!sidebarOpen && !railOpen && wide >= 1024}
        className={sidebarClass(sidebarOpen, railOpen)}
      >
        <div className="flex items-center justify-between lg:hidden">
          <p className="display text-xl">Search &amp; filters</p>
          <button aria-label="Close controls" onClick={() => setRailOpen(false)} className="text-muted hover:text-fg -mr-2 grid size-11 place-items-center rounded-lg">
            <X className="size-5" />
          </button>
        </div>

        <div className="relative">
          <Search className="text-dim pointer-events-none absolute top-2.5 left-3 size-4" aria-hidden />
          <input
            className="field pl-9"
            placeholder="Jump to a project…"
            aria-label="Jump to a project on the graph"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && matches[0] && goTo(matches[0].id)}
          />
          {matches.length > 0 && (
            <ul className="border-line bg-raised mt-1 overflow-hidden rounded-[10px] border">
              {matches.map((m) => (
                <li key={m.id}>
                  <button
                    onClick={() => goTo(m.id)}
                    className="hover:bg-surface-2 flex w-full justify-between gap-2 px-3 py-2 text-left text-sm"
                  >
                    <span className="truncate">{m.title}</span>
                    <span className="text-dim text-xs">{m.release?.slice(0, 4) ?? "TBA"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="eyebrow mb-2">Layout</p>
          <div role="radiogroup" aria-label="Layout" className="border-line grid grid-cols-2 rounded-[10px] border p-0.5">
            {(
              [
                ["galaxy", "Galaxy", "Universes in regions and orbits around the Sacred Timeline"],
                ["relationship", "Relationships", "Universes drawn together by their cross-universe connections"],
              ] as const
            ).map(([id, label, hint]) => (
              <button
                key={id}
                role="radio"
                aria-checked={layout === id}
                title={hint}
                onClick={() => setLayout(id)}
                className={cn("rounded-[8px] py-1.5 text-xs transition-colors", layout === id ? "bg-accent-soft text-fg" : "text-muted hover:text-fg")}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-dim mt-1.5 text-[11px]">Focus on a single universe from the Universes section below.</p>
        </div>

        <div>
          <p className="eyebrow mb-2">Nodes</p>
          <div
            role="radiogroup"
            aria-label="Node style"
            className="border-line grid grid-cols-3 rounded-[10px] border p-0.5"
          >
            {VIEWS.map((v) => (
              <button
                key={v.id}
                role="radio"
                aria-checked={view === v.id}
                onClick={() => setView(v.id)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[8px] py-1.5 text-xs transition-colors",
                  view === v.id ? "bg-accent-soft text-fg" : "text-muted hover:text-fg",
                )}
              >
                <v.icon className="size-3.5" /> {v.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button className="chip" aria-pressed={colorBy === "universe"} onClick={() => setColorBy("universe")}>
              Colour by universe
            </button>
            <button className="chip" aria-pressed={colorBy === "canon"} onClick={() => setColorBy("canon")}>
              Colour by canon classification
            </button>
            <button className="chip" aria-pressed={showCharacters} onClick={() => setShowCharacters((s) => !s)}>
              <Users className="size-3" /> Character nodes
            </button>
          </div>
        </div>

        <div>
          <p className="eyebrow mb-2">Relationships</p>
          <div className="flex flex-wrap gap-1.5">
            <button className="chip" aria-pressed={showCross} onClick={() => setShowCross((s) => !s)}>
              <span className="h-1 w-3 rounded bg-gradient-to-r from-[#e54855] to-[#a78bfa]" />
              Cross-universe connections
            </button>
            {[...CONNECTION_TYPES, "inferred" as const, "theory" as const].map((t) => (
              <button
                key={t}
                className="chip"
                aria-pressed={!offTypes.has(t)}
                onClick={() =>
                  setOffTypes((s) => {
                    const n = new Set(s);
                    if (n.has(t)) n.delete(t);
                    else n.add(t);
                    return n;
                  })
                }
              >
                {t in CONNECTION_COLOR ? (
                  <>
                    <span
                      className="h-0.5 w-3 rounded"
                      style={{ background: CONNECTION_COLOR[t as keyof typeof CONNECTION_COLOR] }}
                    />
                    {CONNECTION_LABEL[t as keyof typeof CONNECTION_LABEL]}
                  </>
                ) : t === "inferred" ? (
                  "┄ Inferred links"
                ) : (
                  "··· Fan theories"
                )}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="eyebrow mb-2 flex items-center gap-1.5">
            <Layers className="size-3" /> Universes
          </p>
          <label className="mb-2 block">
            <span className="sr-only">Focus on one universe</span>
            <select className="field" value={isolate ?? ""} onChange={(e) => isolateUniverse(e.target.value || null)}>
              <option value="">Focus mode: show every universe</option>
              {selectableUniverses(data).map((u) => (
                <option key={u.id} value={u.id}>
                  Only {universeLabel(u)}
                </option>
              ))}
            </select>
          </label>
          <p className="text-dim mb-2 text-[11px]">Pressed = open as a galaxy. Unpress to fold it into one node.</p>
          <div className="flex flex-wrap gap-1.5">
            {selectableUniverses(data).map((u) => {
              const open = !collapsed.includes(u.id);
              return (
                <button
                  key={u.id}
                  className="chip"
                  aria-pressed={open}
                  title={open ? "Fold into one node" : "Open into individual projects"}
                  onClick={() => toggleUniverse(u.id)}
                  onDoubleClick={() => graphRef.current?.focusUniverse(u.id)}
                >
                  <span className="size-2 rounded-full" style={{ background: u.color }} />
                  {u.earth.primary && <span className="font-mono text-[10px] tracking-wide opacity-80">{u.earth.primary.number}</span>}
                  {u.name}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex gap-3 text-xs">
            <button className="link" onClick={() => setCollapsed([])}>
              Open all
            </button>
            <button
              className="link"
              onClick={() => {
                setCollapsed(selectableUniverses(data).filter((u) => u.id !== "earth-616").map((u) => u.id));
                if (project && project.universe !== "earth-616") select(null);
              }}
            >
              Fold all but the Sacred Timeline
            </button>
          </div>
        </div>

        <div className="border-line border-t pt-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="display text-lg">Filters</p>
            {count > 0 && (
              <button className="link text-xs" onClick={() => setFilters({})}>
                Clear {count}
              </button>
            )}
          </div>
          <FilterPanel data={data} value={filters} onChange={setFilters} />
        </div>
        <button
          onClick={() => setRailOpen(false)}
          className="bg-accent rounded-lg py-2.5 text-sm font-semibold lg:hidden"
        >
          Show {shownCount} projects
        </button>
      </aside>

      {/* Character highlight banner */}
      {char && !project && !selectedEdge && (
        <div className="glass absolute top-20 left-1/2 z-10 flex w-[min(92vw,34rem)] -translate-x-1/2 items-center gap-3 px-4 py-3 lg:top-4 lg:right-4 lg:left-auto lg:translate-x-0">
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Highlighting</p>
            <p className="truncate text-sm font-semibold">
              {char.name} — {char.appearances.length} appearances
              {char.upcoming.length > 0 && `, ${char.upcoming.length} upcoming`}
            </p>
          </div>
          <Link href={`/characters/${char.id}`} className="chip">
            Profile
          </Link>
          <button
            aria-label="Clear character highlight"
            onClick={() => {
              setCharacter(null);
              syncUrl(null, null);
            }}
            className="text-muted hover:text-fg p-1"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Connection panel */}
      <AnimatePresence>
        {selectedEdge && !project && (
          <motion.aside
            key={selectedEdge.id}
            aria-label="Connection details"
            data-testid="edge-panel"
            data-lenis-prevent
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="glass absolute inset-x-2 bottom-2 z-20 max-h-[62dvh] overflow-y-auto p-4 sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[23rem]"
          >
            <EdgePanel data={data} edge={selectedEdge} onPick={goTo} onClose={() => setSelectedEdge(null)} />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Project panel */}
      <AnimatePresence>
        {project && (
          <motion.aside
            key={project.id}
            aria-label={`${project.title} details`}
            data-testid="detail-panel"
            data-lenis-prevent
            // Phones: a bottom sheet that slides up and can be swiped down by its handle. Wider: a side panel.
            initial={narrow ? { opacity: 0, y: 60 } : { opacity: 0, x: 24 }}
            animate={narrow ? { opacity: 1, y: 0 } : { opacity: 1, x: 0 }}
            exit={narrow ? { opacity: 0, y: 60 } : { opacity: 0, x: 24 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            drag={narrow ? "y" : false}
            dragListener={false}
            dragControls={sheetDrag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 600) select(null);
            }}
            className="glass absolute inset-x-2 bottom-2 z-20 max-h-[62dvh] overflow-y-auto overscroll-contain p-4 pt-2 sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[23rem] sm:pt-4"
          >
            {narrow && (
              <div
                aria-hidden
                onPointerDown={(e) => sheetDrag.start(e)}
                className="-mx-4 mb-1 flex h-6 cursor-grab touch-none items-center justify-center"
              >
                <span className="h-1 w-10 rounded-full bg-white/25" />
              </div>
            )}
            <button
              aria-label="Close details"
              onClick={() => select(null)}
              className="text-muted hover:text-fg absolute top-1 right-1 grid size-11 place-items-center rounded-lg sm:top-2 sm:right-2 sm:size-9"
            >
              <X className="size-4" />
            </button>
            <div className="flex gap-3">
              <Poster
                project={project}
                color={uni.get(project.universe)!.color}
                className="w-24 shrink-0 text-[8px]"
                sizes="96px"
              />
              <div className="min-w-0 pr-5">
                <p className="eyebrow">
                  {TYPE_LABEL[project.type]}
                  {project.phase ? ` · Phase ${project.phase}` : ""}
                </p>
                <h2 className="display mt-1 text-2xl text-balance">{project.title}</h2>
                <p className="text-muted mt-1 text-xs">{formatDate(project.release)}</p>
                <StatusBadge status={project.status} className="mt-1.5" />
                <p className="text-dim mt-0.5 text-xs">
                  {uni.get(project.universe)!.name} · {TIER_LABEL[project.tier]}
                </p>
                <div className="mt-1">
                  <EarthInline universe={uni.get(project.universe)!} />
                </div>
              </div>
            </div>
            <p className="text-muted mt-3 text-sm leading-relaxed">{project.synopsis}</p>

            <div className="border-line mt-4 rounded-[10px] border bg-black/30 p-3">
              <CanonBadge canon={data.canon[project.id]} />
              <p className="text-muted mt-2 text-xs leading-relaxed">{data.canon[project.id].explanation}</p>
              <p className="mt-2">
                <SourceLink source={data.sources.find((s) => s.id === data.canon[project.id].source)} />
              </p>
            </div>

            <SeriesSummary data={data} id={project.id} />
            {arcsOf(data, project.id).map((a) => (
              <div key={a.storyline.id} className="border-line mt-4 rounded-[10px] border bg-black/30 p-3 text-xs">
                <p className="eyebrow mb-1">
                  Part {a.index + 1} of {a.count} · {a.storyline.name}
                </p>
                <div className="flex flex-wrap justify-between gap-2">
                  {a.prev ? (
                    <button className="link" onClick={() => goTo(a.prev!.id)}>
                      ← {a.prev.title}
                    </button>
                  ) : (
                    <span className="text-dim">Start of the arc</span>
                  )}
                  {a.next ? (
                    <button className="link" onClick={() => goTo(a.next!.id)}>
                      {a.next.title} →
                    </button>
                  ) : (
                    <span className="text-dim">End of the arc</span>
                  )}
                </div>
              </div>
            ))}

            <div className="mt-4">
              <p className="eyebrow mb-1.5 flex items-center gap-1.5">
                <Clock className="size-3" /> Timeline position
              </p>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <dt className="text-dim">Release order</dt>
                <dd>
                  {releaseOrder.includes(project.id)
                    ? `#${releaseOrder.indexOf(project.id) + 1} of ${releaseOrder.length}`
                    : "Not yet released"}
                </dd>
                <dt className="text-dim">Chronological</dt>
                <dd>
                  {chronoOrder.includes(project.id)
                    ? `#${chronoOrder.indexOf(project.id) + 1} of ${chronoOrder.length}`
                    : "Outside the main timeline"}
                </dd>
                <dt className="text-dim">Set</dt>
                <dd>{project.setting}</dd>
              </dl>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Link href={`/timeline?order=chronological&focus=${project.id}`} className="chip">
                  Open the timeline
                </Link>
                <button className="chip" onClick={() => isolateUniverse(project.universe)}>
                  <Focus className="size-3" /> Only {uni.get(project.universe)!.name}
                </button>
              </div>
            </div>

            <Related data={data} id={project.id} onPick={goTo} />

            {(ix.charactersIn.get(project.id)?.length ?? 0) > 0 && (
              <div className="mt-4">
                <p className="eyebrow mb-2">Characters — click to trace</p>
                <div className="flex flex-wrap gap-1.5">
                  {ix.charactersIn.get(project.id)!.map((c) => (
                    <button
                      key={c.id}
                      className="chip"
                      onClick={() => {
                        setSelected(null);
                        setCharacter(c.id);
                        syncUrl(null, c.id);
                      }}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Link
              href={`/projects/${project.id}`}
              className="bg-accent hover:bg-accent-strong mt-5 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold text-white transition-colors"
            >
              Open full page <ArrowRight className="size-4" />
            </Link>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}

function EdgePanel({
  data,
  edge,
  onPick,
  onClose,
}: {
  data: Dataset;
  edge: GraphEdge;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const ix = indexOf(data);
  const uni = new Map(data.universes.map((u) => [u.id, u]));
  const conns = edge.links.map((i) => data.connections[i]);
  const bridge = edge.type === "bridge";
  const [a, b] = edge.universes ?? ["", ""];
  return (
    <>
      <button
        aria-label="Close connection details"
        onClick={onClose}
        className="text-muted hover:text-fg absolute top-1 right-1 grid size-11 place-items-center rounded-lg sm:top-2 sm:right-2 sm:size-9"
      >
        <X className="size-4" />
      </button>
      <p className="eyebrow">{bridge ? "Cross-universe bridge" : "Connection"}</p>
      <h2 className="display mt-1 pr-6 text-2xl text-balance">
        {bridge ? (
          <>
            <span style={{ color: uni.get(a)!.color }}>{uni.get(a)!.name}</span>
            <span className="text-dim"> ↔ </span>
            <span style={{ color: uni.get(b)!.color }}>{uni.get(b)!.name}</span>
          </>
        ) : (
          CONNECTION_LABEL[edge.type as keyof typeof CONNECTION_LABEL]
        )}
      </h2>
      {bridge && (
        <p className="text-muted mt-1 text-xs">
          {conns.length} connection{conns.length === 1 ? "" : "s"} link these universes. Each is listed below with why
          it exists and whether it is official.
        </p>
      )}
      <ul className="mt-4 flex flex-col gap-3">
        {conns.map((c) => {
          const from = ix.project.get(c.from)!;
          const to = ix.project.get(c.to)!;
          const crosses = from.universe !== to.universe;
          return (
            <li key={`${c.from}>${c.to}>${c.type}`} className="border-line rounded-[10px] border bg-black/30 p-3">
              <div className="flex flex-wrap items-center gap-x-1.5 text-sm">
                <button className="link text-left" onClick={() => onPick(from.id)}>
                  {from.title}
                </button>
                <span className="text-dim">→</span>
                <button className="link text-left" onClick={() => onPick(to.id)}>
                  {to.title}
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <ConnectionTag connection={c} />
                {crosses && (
                  <span className="text-[11px] text-violet-300">
                    {uni.get(from.universe)!.name} → {uni.get(to.universe)!.name}
                  </span>
                )}
              </div>
              <p className="text-fg mt-2 text-sm leading-relaxed">{c.note}</p>
              <div
                className="mt-2 rounded-md border px-2 py-1.5 text-[11px] leading-snug"
                style={{
                  borderColor: `${CONFIDENCE_COLOR[c.confidence]}55`,
                  background: `${CONFIDENCE_COLOR[c.confidence]}0d`,
                }}
              >
                <ConfidenceTag confidence={c.confidence} />
                <p className="text-muted mt-1">{CONFIDENCE_DEFINITION[c.confidence]}</p>
                <p className="mt-1">
                  {c.source === "on-screen" ? (
                    <span className="text-dim">Evidence: shown on screen in these projects.</span>
                  ) : (
                    <SourceLink source={data.sources.find((x) => x.id === c.source)} />
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Regular polygon points for legend swatches. */
const poly = (n: number, r = 7, c = 8) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2 - Math.PI / 2;
    return `${(c + Math.cos(t) * r).toFixed(1)},${(c + Math.sin(t) * r).toFixed(1)}`;
  }).join(" ");

function Legend({ onClose }: { onClose: () => void }) {
  const row = "flex items-center gap-2";
  const swatch = "size-4 shrink-0";
  return (
    <section
      aria-label="Legend"
      data-lenis-prevent
      className="glass text-muted max-h-[60dvh] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto p-3 text-[11px]"
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="eyebrow text-fg">Legend</p>
        <button aria-label="Close legend" onClick={onClose} className="hit-44 hover:text-fg p-0.5">
          <X className="size-3.5" />
        </button>
      </div>

      <p className="eyebrow mb-1.5">Size</p>
      <div className="mb-3 flex items-end gap-3">
        {[
          [22, "Major crossover"],
          [16, "Film"],
          [12, "Series / animation"],
        ].map(([s, l]) => (
          <span key={l} className="flex flex-col items-center gap-1">
            <span className="border-accent bg-surface rounded-full border-2" style={{ width: s, height: s }} />
            {l}
          </span>
        ))}
      </div>

      <p className="eyebrow mb-1.5">Frame shape</p>
      <div className="mb-3 grid grid-cols-2 gap-1.5">
        {[
          [0, "Film"],
          [6, "Series"],
          [8, "Animation"],
          [5, "Special"],
        ].map(([n, l]) => (
          <span key={l} className={row}>
            <svg viewBox="0 0 16 16" className={swatch} aria-hidden>
              {n === 0 ? (
                <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              ) : (
                <polygon points={poly(n as number)} fill="none" stroke="currentColor" strokeWidth="1.5" />
              )}
            </svg>
            {l}
          </span>
        ))}
      </div>

      <p className="eyebrow mb-1.5">Status</p>
      <div className="mb-3 flex flex-col gap-1.5">
        <span className={row}>
          <svg viewBox="0 0 16 16" className={swatch} aria-hidden>
            <circle cx="8" cy="8" r="6" fill="none" stroke="#e54855" strokeWidth="1.8" strokeDasharray="3 2" />
            <circle cx="8" cy="8" r="7.5" fill="none" stroke="#e54855" strokeOpacity=".35" strokeWidth="1" />
          </svg>
          Not yet released: glowing dashed frame
        </span>
        <span className={row}>
          <svg viewBox="0 0 16 16" className={swatch} aria-hidden>
            <circle cx="8" cy="8" r="4.5" fill="none" stroke="#2dd4bf" strokeWidth="1.8" />
            <circle
              cx="8"
              cy="8"
              r="7"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="1.6"
              strokeDasharray="0.1 2.6"
              strokeLinecap="round"
            />
          </svg>
          Canon status unclear: dotted amber halo
        </span>
        <span className={row}>
          <svg viewBox="0 0 16 16" className={swatch} aria-hidden>
            <circle cx="8" cy="8" r="6.5" fill="none" stroke="#f5a524" strokeWidth="1" />
            <circle cx="8" cy="8" r="4.5" fill="none" stroke="#f5a524" strokeWidth="1" />
          </svg>
          Folded universe (click to open)
        </span>
      </div>

      <p className="eyebrow mb-1.5">Connections</p>
      <div className="mb-1.5 grid grid-cols-2 gap-1.5">
        {CONNECTION_TYPES.map((t) => (
          <span key={t} className={row}>
            <span className="h-0.5 w-4 shrink-0 rounded" style={{ background: CONNECTION_COLOR[t] }} />
            {CONNECTION_LABEL[t]}
          </span>
        ))}
      </div>
      <div className="mb-3 flex flex-col gap-1.5">
        <span className={row}>
          <svg viewBox="0 0 16 4" className="h-1 w-4 shrink-0" aria-hidden>
            <line x1="0" y1="2" x2="16" y2="2" stroke="currentColor" strokeWidth="2" />
          </svg>
          Solid: officially confirmed or connected
        </span>
        <span className={row}>
          <svg viewBox="0 0 16 4" className="h-1 w-4 shrink-0" aria-hidden>
            <line x1="0" y1="2" x2="16" y2="2" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />
          </svg>
          Dashed: inferred (strongly supported or unconfirmed)
        </span>
        <span className={row}>
          <svg viewBox="0 0 16 4" className="h-1 w-4 shrink-0" aria-hidden>
            <line x1="0" y1="2" x2="16" y2="2" stroke="currentColor" strokeWidth="2" strokeDasharray="1 3" />
          </svg>
          Dotted: fan theory
        </span>
      </div>

      <p className="eyebrow mb-1.5">Universes</p>
      <div className="flex flex-col gap-1.5">
        <span className={row}>
          <span className="size-4 shrink-0 rounded-full border border-[#e54855]/60 bg-[#e54855]/10" />
          Universe boundary: drag to move, double-click to zoom, click its ring or name tag to fold
        </span>
        <span className={row}>
          <span className="h-1.5 w-4 shrink-0 rounded bg-gradient-to-r from-[#e54855] to-[#a78bfa] opacity-70" />
          Bridge between universes; the number counts the links
        </span>
        <span className={row}>
          <span className="size-4 shrink-0 rounded-md border border-dashed border-[#facc15]/70" />
          Franchise grouping: a frame around related continuities (not a universe, not a connection)
        </span>
        <span className={row}>
          <svg viewBox="0 0 16 16" className={swatch} aria-hidden>
            <polygon points="8,1.5 14.5,8 8,14.5 1.5,8" fill="#fb923c" stroke="#fff7ed" strokeWidth="1" />
          </svg>
          Divergence: where timelines split from a shared history
        </span>
        <span className={row}>
          <span className="text-dim w-4 shrink-0 text-center italic">…</span>
          Records spiral outward in story order (earliest at the centre); undated ones sit on a marked
          &ldquo;unplaced&rdquo; arc
        </span>
      </div>

      <p className="eyebrow mt-3 mb-1.5">Universe relationships</p>
      <div className="flex flex-col gap-1.5">
        {(Object.keys(LINEAGE_STYLE) as (keyof typeof LINEAGE_STYLE)[]).map((r) => (
          <span key={r} className={row}>
            <svg viewBox="0 0 16 4" className="h-1 w-4 shrink-0" aria-hidden>
              <line x1="0" y1="2" x2="16" y2="2" stroke={LINEAGE_STYLE[r].color} strokeWidth="2" strokeDasharray={LINEAGE_STYLE[r].dash?.map((n) => n / 2).join(" ")} />
            </svg>
            {LINEAGE_STYLE[r].label}
          </span>
        ))}
      </div>
    </section>
  );
}

export function Related({ data, id, onPick }: { data: Dataset; id: string; onPick: (id: string) => void }) {
  const r = relations(data, id);
  const section = (title: string, items: Linked[]) =>
    items.length === 0 ? null : (
      <div key={title} className="mt-4">
        <p className="eyebrow mb-1.5">
          {title} · {items.length}
        </p>
        <ul className="flex flex-col">
          {items.map((l) => (
            <li key={`${l.connection.from}${l.connection.to}${l.connection.type}`}>
              <button
                onClick={() => onPick(l.project.id)}
                className="w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/5"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-sm">{l.project.title}</span>
                  <ConnectionTag connection={l.connection} />
                </span>
                <span className="text-dim block text-xs leading-snug">{l.connection.note}</span>
                {!isOfficial(l.connection) && <ConfidenceTag confidence={l.connection.confidence} />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <>
      {section("Watch before", r.before)}
      {section("Continues in", r.after)}
      {section("Also connected", r.related)}
    </>
  );
}

/** Season and episode progress for a series, shown in the project panel. */
export function SeriesSummary({ data, id }: { data: Dataset; id: string }) {
  const prog = seriesProgress(data, id);
  if (!prog) return null;
  return (
    <div className="border-line mt-4 rounded-[10px] border bg-black/30 p-3 text-xs">
      <p className="eyebrow mb-1.5">Episodes</p>
      <p>
        {prog.total ? (
          <>
            <strong>{prog.released}</strong> of {prog.total} released
            {prog.remaining > 0 && <span className="text-dim"> · {prog.remaining} to come</span>}
          </>
        ) : (
          <span className="text-muted">Episode count not announced</span>
        )}
      </p>
      {prog.completion !== null && (
        <div className="bg-surface-2 mt-2 h-1 overflow-hidden rounded-full" aria-hidden>
          <div className="bg-accent h-full rounded-full" style={{ width: `${prog.completion * 100}%` }} />
        </div>
      )}
      <ul className="mt-2 flex flex-col gap-0.5">
        {prog.seasons.map((s) => (
          <li key={s.season.season} className="flex justify-between gap-2">
            <span>Season {s.season.season}</span>
            <span className="text-dim">
              {s.state === "completed"
                ? `Completed · ${s.released} episodes`
                : s.state === "ongoing"
                  ? `Airing · ${s.released}/${s.total}`
                  : s.premiere
                    ? `Premieres ${formatDate(s.premiere)}`
                    : "Not yet dated"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
