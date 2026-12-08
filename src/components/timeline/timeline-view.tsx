"use client";

import { ArrowRight, Clock, Focus as FocusIcon, Info, Layers, Maximize, Minus, Plus, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CanonBadge, SourceLink, StatusBadge } from "@/components/bits";
import { ControlButton, SIDEBAR_INSET, SidebarHandle, sidebarClass, SpaceBackdrop } from "@/components/canvas-chrome";
import { EarthInline } from "@/components/designation";
import { Related, SeriesSummary } from "@/components/graph/universe-explorer";
import { Poster } from "@/components/poster";
import { TimelineExplorer } from "@/components/timeline-explorer";
import { CONFIDENCE_LABEL, CONNECTION_COLOR, CONTINUITY_LABEL, formatDate, indexOf, STATUS_LABEL, TIER_LABEL, TYPE_LABEL } from "@/lib/derive";
import { type Dataset } from "@/lib/schema";
import { positions, timelineLayout, type TimelineEvent, type TimelineLayout } from "@/lib/timeline/layout";
import { changedSettings, DEFAULT_SETTINGS, FILTERS, ORDERS, settingsQuery, VIEWS, type TimelineSettings } from "@/lib/timeline/settings";
import type { TimelineMode } from "@/lib/timeline-modes";
import { useSidebar } from "@/lib/use-sidebar";
import { universeLabel } from "@/lib/designations";
import { isTitleCard, posterSrc } from "@/lib/artwork";
import { cn } from "@/lib/utils";
import { LaneTags, type LaneTagsHandle } from "./lane-tags";
import { LanesView, type DrawOptions, type Focus, type Highlight } from "./lanes-view";
import { TimelineCanvas, type CanvasHandle, type Insets } from "./timeline-canvas";
import "./timeline.css";

const LIST_MODE: Record<TimelineSettings["order"], TimelineMode> = {
  release: "release",
  chronological: "chronological",
  episodes: "episodes",
  universe: "universe",
};
const subscribeResize = (fn: () => void) => {
  window.addEventListener("resize", fn);
  return () => window.removeEventListener("resize", fn);
};

type Box = { x0: number; y0: number; x1: number; y1: number };

/** The drawing rectangle that shows one lane. */
function laneBox(layout: TimelineLayout, u: string): Box | null {
  const s = layout.strands.find((x) => x.universe === u);
  if (!s) return null;
  return { x0: s.x0 - 40, x1: s.x1 + 60, y0: Math.min(s.lane, 0) - 160, y1: Math.max(s.lane, 0) + 160 };
}

const PHONE = "(max-width: 639px)";
const subscribePhone = (fn: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
};

export function TimelineView({
  data,
  today,
  initial,
}: {
  data: Dataset;
  today: string;
  initial: { settings: TimelineSettings; focus: string | null; listMode: TimelineMode; character: string; viewChosen?: boolean };
}) {
  const ix = useMemo(() => indexOf(data), [data]);
  const pos = useMemo(() => positions(data), [data]);
  const images = useMemo(
    // Circles are drawn with a crop: title cards use their square, fitted thumbnail so the logo stays whole.
    () => Object.fromEntries(data.projects.map((p) => [p.id, posterSrc(p.id, isTitleCard(p.id) ? "thumb" : "full")]).filter(([, v]) => v)) as Record<string, string>,
    [data],
  );
  const [settings, setSettings] = useState<TimelineSettings>(initial.settings);
  // Phones open on the single-column list; the lane map stays one tap away, and a view chosen in
  // the URL or by the reader always wins.
  const phone = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);
  const [viewChosen, setViewChosen] = useState(!!initial.viewChosen);
  const { order, universe, filters } = settings;
  const view = phone && !viewChosen ? "list" : settings.view;
  const update = useCallback((patch: Partial<TimelineSettings>) => {
    if (patch.view) setViewChosen(true);
    setSettings((s) => ({ ...s, ...patch }));
  }, []);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [hover, setHover] = useState<{ e: TimelineEvent; x: number; y: number } | null>(null);
  const [query, setQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useSidebar();
  const [viewport, setViewport] = useState("");
  const canvas = useRef<CanvasHandle>(null);
  const tags = useRef<LaneTagsHandle>(null);
  const lastView = useRef<{ x0: number; x1: number; y0: number; y1: number; k: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const layout = useMemo(() => timelineLayout(data, { order, filters, universe, collapsed, today }), [data, order, filters, universe, collapsed, today]);
  const collapsedSet = useMemo(() => new Set(collapsed), [collapsed]);
  const events = useMemo(() => layout.strands.flatMap((s) => s.events), [layout]);
  const junctions = layout.junctions;

  // A deep-linked record (?focus=) starts selected.
  const [selectedId, setSelectedId] = useState<string | null>(() => (initial.focus && events.some((e) => e.id === initial.focus) ? initial.focus : null));
  const selected = useMemo(() => (selectedId ? (events.find((e) => e.id === selectedId) ?? null) : null), [selectedId, events]);

  // Isolation: the chosen universe stays lit, the universes it crosses with half-lit, the rest dim.
  // (In one-universe order that universe is already the centre lane.)
  const focus: Focus | null = useMemo(() => {
    if (!universe || order === "universe") return null;
    const linked = new Set<string>();
    for (const c of data.connections) {
      const a = ix.project.get(c.from)!.universe;
      const b = ix.project.get(c.to)!.universe;
      if (a === universe && b !== universe) linked.add(b);
      if (b === universe && a !== universe) linked.add(a);
    }
    return { universe, linked };
  }, [universe, order, data, ix]);

  const highlight: Highlight = useMemo(() => {
    if (!selected) return { selected: null, related: new Set(), universes: new Set() };
    const related = new Set<string>();
    const universes = new Set<string>([selected.universe]);
    for (const j of junctions)
      if (j.from === selected.id || j.to === selected.id) {
        related.add(j.from);
        related.add(j.to);
      }
    for (const e of events) if (related.has(e.id)) universes.add(e.universe);
    if (selected.episode) for (const e of events) if (e.project.id === selected.project.id) related.add(e.id);
    return { selected: selected.id, related, universes };
  }, [selected, junctions, events]);

  const options: DrawOptions = useMemo(
    () => ({ connections: settings.connections, artwork: settings.artwork, episodes: settings.episodes || order === "episodes" }),
    [settings.connections, settings.artwork, settings.episodes, order],
  );

  // ------------------------------------------------------------------ panels and camera
  const wide = useSyncExternalStore(subscribeResize, () => window.innerWidth, () => 1440);
  const insets: Insets = useMemo(
    () => ({
      // The sidebar, plus room for the lane tags pinned to the canvas edge.
      left: (wide >= 1024 && sidebarOpen ? SIDEBAR_INSET : 0) + (wide >= 640 ? 200 : 0),
      right: selected && wide >= 640 ? 384 : 0,
      top: 96,
      bottom: selected && wide < 640 ? 360 : 56,
    }),
    [wide, sidebarOpen, selected],
  );
  const frame = useCallback(
    (animate = true, all = false) => {
      const c = canvas.current;
      if (!c || view !== "map") return;
      const xs = events.map((e) => e.x);
      const x0 = Math.min(...xs, 0) - 120;
      const x1 = Math.max(...xs, 1000) + 160;
      if (all) return c.fit({ x0, x1, y0: layout.top, y1: layout.bottom }, animate);
      if (universe && order !== "universe") {
        const b = laneBox(layout, universe);
        if (b) return c.fit(b, animate);
      }
      // Open around "now" (the latest released record) at a readable scale for this screen, with
      // the upcoming stretch to the right; pan left for earlier records.
      const released = events.filter((e) => !e.upcoming).map((e) => e.x);
      const now = released.length ? Math.max(...released) : x1;
      const el = rootRef.current;
      const w = Math.max((el?.clientWidth ?? 1200) - insets.left - insets.right, 200);
      const h = Math.max((el?.clientHeight ?? 700) - insets.top - insets.bottom, 200);
      const k = w < 500 ? 0.6 : 0.78;
      const span = Math.min(w / k, x1 - x0);
      const right = order === "universe" ? x0 + span : Math.min(x1, now + span * 0.3);
      const left = Math.max(x0, right - span);
      const half = Math.min(h / k, layout.bottom - layout.top) / 2;
      c.fit({ x0: left, x1: left + span, y0: -half, y1: half }, animate);
    },
    [view, events, layout, universe, order, insets],
  );
  // Timers and the canvas's ready callback always use the latest framing (with measured insets,
  // not the server-side defaults used while hydrating).
  const frameRef = useRef(frame);
  useEffect(() => {
    frameRef.current = frame;
  });
  // Re-frame when the drawing changes (not on hover, selection or sidebar toggles).
  const drawKey = `${view}|${order}|${universe}|${JSON.stringify(filters)}`;
  useEffect(() => {
    const t = setTimeout(() => frameRef.current(true), 60);
    return () => clearTimeout(t);
  }, [drawKey]);

  const ticks = layout.ticks;
  const onZoom = useCallback(
    (v: { x0: number; x1: number; y0: number; y1: number; k: number }) => {
      lastView.current = v;
      tags.current?.update(v);
      let label = "";
      if (ticks.length) {
        const inView = ticks.filter((t) => t.x >= v.x0 && t.x <= v.x1);
        const first = inView[0] ?? [...ticks].reverse().find((t) => t.x < v.x0) ?? ticks[0];
        const last = inView.at(-1) ?? first;
        label = first.label === last.label ? first.label : `${first.label} – ${last.label}`;
      }
      const next = `${label}|${v.k.toFixed(2)}`;
      setViewport((p) => (p === next ? p : next));
    },
    [ticks],
  );

  // ------------------------------------------------------------------ keyboard and URL
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSelectedId(null);
      setHover(null);
      setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    // Keep the address shareable without a server round trip.
    const url = `${window.location.pathname}${settingsQuery(settings, selected && !selected.episode ? selected.id : null)}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url);
  }, [settings, selected]);

  const onHover = useCallback((e: TimelineEvent | null, x?: number, y?: number) => {
    if (!e) return setHover(null);
    const box = rootRef.current?.getBoundingClientRect();
    setHover({ e, x: (x ?? 0) - (box?.left ?? 0), y: (y ?? 0) - (box?.top ?? 0) });
  }, []);
  const onSelect = useCallback((e: TimelineEvent) => {
    setSelectedId(e.id);
    setHover(null);
  }, []);
  const onToggleLane = useCallback((u: string) => setCollapsed((c) => (c.includes(u) ? c.filter((x) => x !== u) : [...c, u])), []);
  const toggleSidebar = useCallback(() => setSidebarOpen(!sidebarOpen), [sidebarOpen, setSidebarOpen]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const seen = new Set<string>();
    return events.filter((e) => !e.episode && e.project.title.toLowerCase().includes(q) && !seen.has(e.project.id) && seen.add(e.project.id)).slice(0, 8);
  }, [query, events]);
  const goTo = (e: TimelineEvent) => {
    setQuery("");
    setDrawerOpen(false);
    if (collapsed.includes(e.universe)) setCollapsed((c) => c.filter((x) => x !== e.universe));
    setSelectedId(e.id);
    canvas.current?.focus(e.x, e.y, 1.8);
  };
  const goToProject = (id: string) => {
    const e = events.find((x) => x.project.id === id);
    if (e) goTo(e);
  };
  const pickUniverse = (u: string | null) => {
    setSelectedId(null);
    // Selecting the isolated universe again returns to every universe.
    update({ universe: u === null ? (order === "universe" ? "earth-616" : null) : universe === u && order !== "universe" ? null : u });
  };
  const resetAll = () => {
    setSettings({ ...DEFAULT_SETTINGS, view });
    setCollapsed([]);
    setSelectedId(null);
    setQuery("");
  };

  // ------------------------------------------------------------------ readouts
  const uni = useMemo(() => new Map(data.universes.map((u) => [u.id, u])), [data]);
  const shownProjects = new Set(events.map((e) => e.project.id)).size;
  const shownJunctions = junctions.filter((j) => j.role === "crossing" && (settings.connections === "all" || (settings.connections === "official" && j.official))).length;
  const [indexLabel, zoomK] = viewport.split("|");
  const changed = changedSettings({ ...settings, view: DEFAULT_SETTINGS.view, universe: DEFAULT_SETTINGS.universe }).length;
  const besideRail = sidebarOpen ? "lg:left-[21.5rem]" : "lg:left-4";
  const orderNote =
    order === "chronological" && layout.omitted
      ? `${layout.omitted} records have no established in-universe placement (other continuities, undated) and are left out rather than guessed.`
      : order === "universe"
        ? `Read in ${layout.basis === "in-universe" ? "in-universe" : "release"} order; dashed rings are records from other universes that cross over with it.`
        : null;
  const project = selected?.project;

  const title = (
    <div className={cn("pointer-events-none absolute top-4 left-4 z-10 max-w-[70vw] transition-[left] duration-300", besideRail)}>
      <h1 className="display text-3xl sm:text-4xl">
        The Marvel <span className="text-accent">Timeline</span>
      </h1>
      <p className="text-muted mt-1 text-xs sm:text-sm">
        {view === "map"
          ? `${shownProjects} of ${data.projects.length} projects · ${layout.strands.length} universes · ${shownJunctions} crossings · ${ORDERS.find((o) => o.id === order)!.label.toLowerCase()} order`
          : `${data.projects.length} projects · ${data.seasons.reduce((n, s) => n + s.episodes.length, 0)} episodes`}
      </p>
    </div>
  );

  return (
    <div ref={rootRef} className="relative flex-1 overflow-hidden" style={{ minHeight: "calc(100dvh - 3.5rem)" }} data-labels={settings.labels}>
      <SpaceBackdrop />

      {view === "map" ? (
        <>
          <TimelineCanvas
            ref={canvas}
            label="Multiverse timeline: every universe on its own lane, with branch points and crossings"
            insets={insets}
            onBackground={() => setSelectedId(null)}
            onReady={() => setTimeout(() => (selected ? canvas.current?.focus(selected.x, selected.y, 1.6) : frameRef.current(false)), 0)}
            onZoom={onZoom}
          >
            <LanesView
              layout={layout}
              images={images}
              highlight={highlight}
              focus={focus}
              options={options}
              collapsed={collapsedSet}
              onHover={onHover}
              onSelect={onSelect}
            />
          </TimelineCanvas>
          <LaneTags
            ref={(h) => {
              tags.current = h;
              if (h && lastView.current) h.update(lastView.current);
            }}
            left={wide >= 1024 && sidebarOpen ? SIDEBAR_INSET : 0}
            lanes={layout.strands.map((s) => ({
              universe: s.universe,
              name: s.name,
              earth: uni.get(s.universe)!.earth.primary?.number ?? null,
              color: s.color,
              lane: s.lane,
              level: s.level,
              count: s.total,
              folded: collapsedSet.has(s.universe),
            }))}
            selected={universe}
            onPick={pickUniverse}
            onFold={onToggleLane}
          />
          {events.length === 0 && (
            <div className="absolute inset-0 grid place-items-center">
              <p className="glass text-muted px-4 py-3 text-sm">No records match these filters.</p>
            </div>
          )}
          {hover && <Tooltip e={hover.e} x={hover.x} y={hover.y} data={data} pos={pos} />}
          <div
            className="glass absolute right-3 bottom-3 z-10 flex flex-col overflow-hidden transition-[right] duration-300 sm:right-4 sm:bottom-4"
            role="toolbar"
            aria-label="Camera"
            style={insets.right ? { right: insets.right + 16 } : undefined}
          >
            <ControlButton label="Zoom in" onClick={() => canvas.current?.zoomBy(1.35)}>
              <Plus className="size-4" />
            </ControlButton>
            <ControlButton label="Zoom out" onClick={() => canvas.current?.zoomBy(1 / 1.35)}>
              <Minus className="size-4" />
            </ControlButton>
            <ControlButton label="Fit everything" onClick={() => frame(true, true)}>
              <Maximize className="size-4" />
            </ControlButton>
            <ControlButton label="Reset view" onClick={() => frame(true)}>
              <RotateCcw className="size-4" />
            </ControlButton>
          </div>
        </>
      ) : (
        <div className="absolute inset-0 overflow-y-auto transition-[padding] duration-300" style={{ paddingLeft: wide >= 1024 && sidebarOpen ? SIDEBAR_INSET : 0 }} data-lenis-prevent>
          {title}
          <div className="mx-auto max-w-4xl px-4 pt-28 pb-20">
            <TimelineExplorer
              key={`${order}|${universe}`}
              data={data}
              today={today}
              initialMode={order === "release" && initial.listMode !== "release" ? initial.listMode : LIST_MODE[order]}
              initialCharacter={initial.character}
              initialUniverse={universe ?? "earth-616"}
            />
          </div>
        </div>
      )}

      {/* Title: pinned over the map; in the list it scrolls away with the content. */}
      {view === "map" && title}

      {/* Focus-mode banner */}
      {focus && view === "map" && (
        <div className={cn("glass absolute top-24 left-4 z-10 flex items-center gap-3 px-3 py-2 text-sm transition-[left] duration-300 lg:top-[5.5rem]", besideRail)} data-testid="timeline-focus">
          <FocusIcon className="size-4" style={{ color: uni.get(focus.universe)!.color }} />
          <span>
            Only <strong>{uni.get(focus.universe)!.name}</strong>
          </span>
          <button className="chip" onClick={() => pickUniverse(null)}>
            Show all universes
          </button>
        </div>
      )}

      {/* Bottom-left: mobile controls, the legend and where the view is */}
      <div className={cn("absolute bottom-3 left-3 z-20 flex max-w-[calc(100%-5rem)] flex-wrap items-end gap-2 transition-[left] duration-300 lg:bottom-4 lg:max-w-none", besideRail)}>
        <button onClick={() => setDrawerOpen(true)} aria-expanded={drawerOpen} className="glass flex min-h-11 items-center gap-2 px-3.5 py-2 text-sm lg:hidden">
          <SlidersHorizontal className="size-4" /> Search &amp; filters
          {changed > 0 && <span className="bg-accent rounded-full px-1.5 text-[11px]">{changed}</span>}
        </button>
        {view === "map" &&
          (legendOpen ? (
            <Legend onClose={() => setLegendOpen(false)} />
          ) : (
            <button onClick={() => setLegendOpen(true)} className="glass flex items-center gap-2 px-3 py-2 text-sm pointer-coarse:min-h-11 pointer-coarse:min-w-11" aria-expanded={false} aria-label="Legend">
              <Info className="size-4" /> <span className="max-[379px]:sr-only">Legend</span>
            </button>
          ))}
        {view === "map" && indexLabel && (
          <p className="glass text-muted hidden px-3 py-2 text-xs tabular-nums md:block" data-testid="timeline-index">
            {indexLabel} · {Number(zoomK).toFixed(2)}×
          </p>
        )}
      </div>

      {/* Sidebar: a drawer on narrow screens, a collapsible column on wide ones */}
      <SidebarHandle open={sidebarOpen} onToggle={toggleSidebar} controls="timeline-controls" />
      <aside
        id="timeline-controls"
        aria-label="Timeline controls"
        data-lenis-prevent
        inert={!sidebarOpen && !drawerOpen && wide >= 1024}
        className={sidebarClass(sidebarOpen, drawerOpen)}
      >
        <div className="flex items-center justify-between lg:hidden">
          <p className="display text-xl">Search &amp; filters</p>
          <button aria-label="Close controls" onClick={() => setDrawerOpen(false)} className="text-muted hover:text-fg -mr-2 grid size-11 place-items-center rounded-lg">
            <X className="size-5" />
          </button>
        </div>

        <div>
          <p className="eyebrow mb-2">View</p>
          <div role="radiogroup" aria-label="View" className="border-line grid grid-cols-2 rounded-[10px] border p-0.5">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                role="radio"
                aria-checked={view === v.id}
                title={v.hint}
                onClick={() => {
                  update({ view: v.id });
                  setSelectedId(null);
                }}
                className={cn("rounded-[8px] py-1.5 text-xs transition-colors", view === v.id ? "bg-accent-soft text-fg" : "text-muted hover:text-fg")}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {view === "map" && (
          <div className="relative">
            <Search className="text-dim pointer-events-none absolute top-2.5 left-3 size-4" aria-hidden />
            <input
              className="field pl-9"
              placeholder="Jump to a project…"
              aria-label="Jump to a project on the timeline"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches[0]) goTo(matches[0]);
                if (e.key === "Escape") setQuery("");
              }}
            />
            {query.trim().length >= 2 && (
              <ul className="border-line bg-raised mt-1 overflow-hidden rounded-[10px] border">
                {matches.length === 0 && <li className="text-dim px-3 py-2 text-sm">Nothing on the timeline matches.</li>}
                {matches.map((m) => (
                  <li key={m.id}>
                    <button onClick={() => goTo(m)} className="hover:bg-surface-2 flex w-full justify-between gap-2 px-3 py-2 text-left text-sm">
                      <span className="truncate">{m.project.title}</span>
                      <span className="text-dim text-xs">{m.project.release?.slice(0, 4) ?? "TBA"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div>
          <p className="eyebrow mb-2 flex items-center gap-1.5">
            <Clock className="size-3" /> Order
          </p>
          <div role="radiogroup" aria-label="Order" className="flex flex-wrap gap-1.5">
            {ORDERS.map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={order === o.id}
                data-active={order === o.id}
                title={o.hint}
                className="chip"
                onClick={() => {
                  update({ order: o.id, universe: o.id === "universe" ? (universe ?? "earth-616") : universe });
                  setSelectedId(null);
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          {order === "universe" && (
            <label className="mt-2 block">
              <span className="sr-only">Universe to read</span>
              <select className="field" value={universe ?? "earth-616"} onChange={(e) => update({ universe: e.target.value })} aria-label="Universe to read">
                {data.universes
                  .filter((u) => data.projects.some((p) => p.universe === u.id))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {universeLabel(u)}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {orderNote && view === "map" && <p className="text-dim mt-2 text-[11px] leading-snug">{orderNote}</p>}
        </div>

        {view === "map" && (
          <>
            <div>
              <p className="eyebrow mb-2">Show</p>
              <div className="flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    className="chip"
                    aria-pressed={filters[f.key]}
                    onClick={() => {
                      update({ filters: { ...filters, [f.key]: !filters[f.key] } });
                      setSelectedId(null);
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="eyebrow mb-2">Display</p>
              <div className="flex flex-wrap gap-1.5">
                <button className="chip" aria-pressed={settings.artwork} onClick={() => update({ artwork: !settings.artwork })}>
                  Posters
                </button>
                <button
                  className="chip"
                  aria-pressed={settings.episodes || order === "episodes"}
                  disabled={order === "episodes"}
                  title="A ring of ticks per episode around each series (zoom in to see them)"
                  onClick={() => update({ episodes: !settings.episodes })}
                >
                  Episode markers
                </button>
              </div>
              <p className="text-dim mt-3 mb-1.5 text-[11px]">Connections</p>
              <Segmented
                label="Connections"
                value={settings.connections}
                options={[
                  { id: "all", label: "All" },
                  { id: "official", label: "Official only" },
                  { id: "none", label: "None" },
                ]}
                onChange={(connections) => update({ connections })}
              />
              <p className="text-dim mt-3 mb-1.5 text-[11px]">Labels</p>
              <Segmented
                label="Labels"
                value={settings.labels}
                options={[
                  { id: "auto", label: "By zoom" },
                  { id: "always", label: "All" },
                  { id: "off", label: "Off" },
                ]}
                onChange={(labels) => update({ labels })}
              />
            </div>

            <div>
              <p className="eyebrow mb-2 flex items-center gap-1.5">
                <Layers className="size-3" /> Universes
              </p>
              <p className="text-dim mb-2 text-[11px]">Select one to show only it and the universes it crosses with. Fold a lane from its tag on the timeline.</p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Universes">
                {layout.strands.map((s) => {
                  const on = universe === s.universe;
                  const linked = focus?.linked.has(s.universe);
                  return (
                    <button
                      key={s.universe}
                      className={cn("chip", focus && !on && !linked && "opacity-50")}
                      aria-pressed={on}
                      title={on ? "Show every universe again" : `Show only ${s.name}`}
                      onClick={() => pickUniverse(s.universe)}
                    >
                      <span className="size-2 rounded-full" style={{ background: s.color }} />
                      {uni.get(s.universe)!.earth.primary && <span className="font-mono text-[10px] tracking-wide opacity-80">{uni.get(s.universe)!.earth.primary!.number}</span>}
                      {s.name}
                      <span className="text-dim tabular-nums">{s.total}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex gap-3 text-xs">
                <button className="link" onClick={() => pickUniverse(null)}>
                  Show all universes
                </button>
                <button className="link" onClick={() => setCollapsed([])} disabled={collapsed.length === 0}>
                  Unfold all lanes
                </button>
              </div>
            </div>
          </>
        )}

        <div className="border-line flex items-center justify-between border-t pt-4">
          <p className="text-dim text-xs">{changed ? `${changed} setting${changed > 1 ? "s" : ""} changed` : "Default settings"}</p>
          <button className="link text-xs" onClick={resetAll}>
            Reset
          </button>
        </div>
        <button onClick={() => setDrawerOpen(false)} className="bg-accent rounded-lg py-2.5 text-sm font-semibold lg:hidden">
          Show {shownProjects} projects
        </button>
      </aside>

      {/* Project panel, as on the Universe map */}
      <AnimatePresence>
        {project && selected && (
          <motion.aside
            key={selected.id}
            aria-label={`${project.title} details`}
            data-testid="timeline-detail"
            data-lenis-prevent
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="glass absolute inset-x-2 bottom-2 z-20 max-h-[62dvh] overflow-y-auto p-4 sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[23rem]"
          >
            <button aria-label="Close details" onClick={() => setSelectedId(null)} className="text-muted hover:text-fg absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-lg sm:top-2 sm:right-2 sm:size-9">
              <X className="size-4" />
            </button>
            <div className="flex gap-3">
              <Poster project={project} color={uni.get(project.universe)!.color} className="w-24 shrink-0 text-[8px]" sizes="96px" />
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
            {selected.episode && (
              <p className="border-line mt-3 rounded-[10px] border bg-black/30 p-3 text-sm">
                <span className="eyebrow block">
                  Season {selected.episode.season} · Episode {selected.episode.number}
                </span>
                {selected.episode.title} · {selected.episode.date ? formatDate(selected.episode.date) : "Date not announced"}
              </p>
            )}
            <p className="text-muted mt-3 text-sm leading-relaxed">{project.synopsis}</p>
            <div className="border-line mt-4 rounded-[10px] border bg-black/30 p-3">
              <CanonBadge canon={data.canon[project.id]} />
              <p className="text-muted mt-2 text-xs leading-relaxed">{data.canon[project.id].explanation}</p>
              <p className="mt-2">
                <SourceLink source={data.sources.find((s) => s.id === data.canon[project.id].source)} />
              </p>
            </div>
            <SeriesSummary data={data} id={project.id} />
            <div className="mt-4">
              <p className="eyebrow mb-1.5 flex items-center gap-1.5">
                <Clock className="size-3" /> Timeline position
              </p>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <dt className="text-dim">Release order</dt>
                <dd>{pos.release.get(project.id) ? `#${pos.release.get(project.id)!.n} of ${pos.release.get(project.id)!.of}` : "Not yet dated"}</dd>
                <dt className="text-dim">In-universe</dt>
                <dd>{pos.chrono.get(project.id) ? `#${pos.chrono.get(project.id)!.n} of ${pos.chrono.get(project.id)!.of}` : "No established placement"}</dd>
                <dt className="text-dim">Set</dt>
                <dd>{project.setting}</dd>
              </dl>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button className="chip" onClick={() => canvas.current?.focus(selected.x, selected.y, 1.8)}>
                  Centre on the timeline
                </button>
                <button className="chip" onClick={() => pickUniverse(project.universe)}>
                  <FocusIcon className="size-3" /> Only {uni.get(project.universe)!.name}
                </button>
                <Link href={`/?focus=${project.id}`} className="chip">
                  Show on the Universe map
                </Link>
              </div>
            </div>
            <Related data={data} id={project.id} onPick={goToProject} />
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

/** A compact segmented control, styled like the Universe page's node-style switch. */
function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="border-line grid rounded-[10px] border p-0.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn("rounded-[8px] py-1.5 text-xs transition-colors", value === o.id ? "bg-accent-soft text-fg" : "text-muted hover:text-fg")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

type Pos = ReturnType<typeof positions>;

function Tooltip({ e, x, y, data, pos }: { e: TimelineEvent; x: number; y: number; data: Dataset; pos: Pos }) {
  const p = e.project;
  const u = data.universes.find((v) => v.id === p.universe)!;
  const c = data.canon[p.id];
  const chrono = pos.chrono.get(p.id);
  const rel = pos.release.get(p.id);
  return (
    <div className="glass pointer-events-none absolute z-20 w-max max-w-72 -translate-x-1/2 -translate-y-[calc(100%+14px)] px-3 py-2" style={{ left: x, top: y }} role="status" data-testid="timeline-tooltip">
      <p className="text-sm leading-snug font-semibold">{p.title}</p>
      {e.episode && (
        <p className="text-muted text-[11px]">
          S{e.episode.season} · E{e.episode.number} “{e.episode.title}”
        </p>
      )}
      <p className="text-muted mt-0.5 text-[11px]">
        {e.upcoming ? "Upcoming · " : ""}
        {TYPE_LABEL[p.type]} · {e.episode ? (e.episode.date ? formatDate(e.episode.date) : "Date not announced") : p.release ? formatDate(p.release) : "Not yet dated"}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-[11px]">
        <span className="size-2 rounded-full" style={{ background: u.color }} />
        <span className="text-muted">{u.name}</span>
      </p>
      <p className="text-muted mt-0.5 text-[11px]">
        {CONTINUITY_LABEL[c.continuity]} · {CONFIDENCE_LABEL[c.confidence]} · {STATUS_LABEL[p.status]}
      </p>
      <p className="text-dim mt-0.5 text-[11px]">
        Release #{rel ? `${rel.n} of ${rel.of}` : "—"} · Story {chrono ? `#${chrono.n} of ${chrono.of}` : "not placed"}
        {e.episodes ? ` · ${e.episodes.released} of ${e.episodes.total} episodes aired` : ""}
      </p>
    </div>
  );
}

function Legend({ onClose }: { onClose: () => void }) {
  const line = (color: string, dash?: string) => (
    <svg width="26" height="8" aria-hidden className="shrink-0">
      <line x1="1" x2="25" y1="4" y2="4" stroke={color} strokeWidth="2" strokeDasharray={dash} strokeLinecap="round" />
    </svg>
  );
  return (
    <div className="glass w-72 p-3 text-xs" role="region" aria-label="Legend">
      <div className="mb-2 flex items-center justify-between">
        <p className="eyebrow">Legend</p>
        <button aria-label="Close legend" onClick={onClose} className="hit-44 text-muted hover:text-fg p-0.5">
          <X className="size-3.5" />
        </button>
      </div>
      <ul className="text-muted flex flex-col gap-1.5">
        <li className="flex items-center gap-2">
          <svg width="26" height="14" aria-hidden className="shrink-0">
            <circle cx="13" cy="7" r="5" fill="#10121a" stroke="#e54855" strokeWidth="1.5" />
            <circle cx="13" cy="7" r="2" fill="#e54855" />
          </svg>
          Branch point: a universe derived from this record
        </li>
        <li className="flex items-center gap-2">
          <svg width="26" height="14" aria-hidden className="shrink-0">
            <line x1="13" x2="13" y1="1" y2="13" stroke="#a3a3b2" strokeWidth="1.5" />
          </svg>
          Separate continuity: no recorded branch point
        </li>
        <li className="flex items-center gap-2">
          <svg width="26" height="14" aria-hidden className="shrink-0">
            <circle cx="13" cy="7" r="5.5" fill="none" stroke="#a3a3b2" strokeWidth="1.3" strokeDasharray="3 2" />
          </svg>
          Not yet released
        </li>
        {(["continues", "sets-up", "multiverse", "character", "alternate-timeline", "references"] as const).map((t) => (
          <li key={t} className="flex items-center gap-2">
            {line(CONNECTION_COLOR[t])}
            {t === "continues" ? "Story continues" : t === "sets-up" ? "Sets up" : t === "multiverse" ? "Multiverse link" : t === "character" ? "Shared character" : t === "alternate-timeline" ? "Alternate timeline" : "Reference"}
          </li>
        ))}
        <li className="flex items-center gap-2">
          {line("#a3a3b2", "6 5")}
          Inferred (not officially confirmed)
        </li>
        <li className="flex items-center gap-2">
          {line("#a3a3b2", "1.5 4")}
          Fan theory (close zoom only)
        </li>
        <li className="flex items-center gap-2">
          {line("#71717a", "1.5 6")}
          Lane carried forward to a later crossing
        </li>
      </ul>
    </div>
  );
}
