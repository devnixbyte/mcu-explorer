"use client";

import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import { Crosshair, Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import {
  ancestorsOf,
  descendantsOf,
  type EdgeStyle,
  type Family,
  type FamilyRelation,
  generationName,
  layoutFamily,
  type LineagePerson,
  NODE_H,
  NODE_W,
  PORTRAIT_R,
  PORTRAIT_Y,
  visibleMembers,
} from "@/lib/legacy-lineage";
import { cn } from "@/lib/utils";
import { CharacterPicture } from "./character-picture";

export type TraceMode = "off" | "ancestors" | "descendants" | "both";
export type UniverseInfo = { name: string; label: string; short: string; color: string };
export type ProjectInfo = { title: string; year: string | null };

/** Room around the tree: the left margin holds the generation labels. */
const PAD = { l: 150, r: 70, t: 70, b: 60 };
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/** Stroke settings per relationship style; colours are shared with the legend. */
export const EDGE_LOOK: Record<EdgeStyle, { color: string; dash?: string; width: number; glow?: boolean }> = {
  biological: { color: "#d5d8e2", width: 1.7 },
  adoptive: { color: "#7fb0ff", dash: "7 6", width: 1.7 },
  marriage: { color: "#f0b44d", width: 1.5 },
  partner: { color: "#f08fb0", width: 1.7 },
  sibling: { color: "#9aa3b8", width: 1.5 },
  clone: { color: "#4fe3c8", width: 2, glow: true },
  disputed: { color: "#a4a8b5", dash: "1.5 6", width: 2 },
};

export type TreeApi = { fit: (animate?: boolean) => void; focus: (id: string, animate?: boolean) => void; zoomBy: (f: number) => void };

export function FamilyTree({
  family,
  people,
  relations,
  universe,
  projects,
  selected,
  onSelect,
  collapsed,
  onToggleCollapse,
  trace,
  hiddenStyles,
  pathIds,
  focusRequest,
}: {
  family: Family;
  people: Map<string, LineagePerson>;
  /** Relationships among this family's members. */
  relations: FamilyRelation[];
  universe: UniverseInfo;
  projects: Record<string, ProjectInfo>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  collapsed: string[];
  onToggleCollapse: (id: string) => void;
  trace: TraceMode;
  hiddenStyles: Set<EdgeStyle>;
  /** People on a found connection path, highlighted in order. */
  pathIds: string[] | null;
  /** Ask the camera to move to a person (n changes on every request). */
  focusRequest: { id: string; n: number } | null;
}) {
  const visible = useMemo(() => visibleMembers(family, relations, collapsed), [family, relations, collapsed]);
  const layout = useMemo(() => layoutFamily(visible, relations, family.focus), [visible, relations, family.focus]);
  const hiddenCount = useMemo(() => {
    const shown = new Set(visible);
    return new Map(family.members.map((m) => [m, [...descendantsOf(m, relations)].filter((d) => !shown.has(d)).length]));
  }, [family.members, relations, visible]);
  const hasBranch = useMemo(() => new Set(family.members.filter((m) => descendantsOf(m, relations).size > 0)), [family.members, relations]);

  // What to highlight: a traced bloodline, a found path, or the selected person's direct relatives.
  const highlight = useMemo(() => {
    if (pathIds?.length) return { ids: new Set(pathIds), chain: true };
    if (!selected || !visible.includes(selected)) return null;
    if (trace !== "off") {
      const ids = new Set([selected]);
      if (trace !== "descendants") for (const a of ancestorsOf(selected, relations)) ids.add(a);
      if (trace !== "ancestors") for (const d of descendantsOf(selected, relations)) ids.add(d);
      return { ids, chain: true };
    }
    const ids = new Set([selected]);
    for (const r of relations) if (r.from === selected || r.to === selected) ids.add(r.from === selected ? r.to : r.from);
    return { ids, chain: false };
  }, [pathIds, selected, trace, relations, visible]);

  const edgeOn = (people: string[], descent: boolean) => {
    if (!highlight) return null;
    if (highlight.chain) return people.filter((p) => highlight.ids.has(p)).length >= 2 && (descent || !!pathIds?.length);
    return people.includes(selected!);
  };

  // ---- camera
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLDivElement, unknown> | null>(null);
  const layoutRef = useRef(layout);
  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  const api = useRef<TreeApi>({
    fit(animate = true) {
      const el = viewportRef.current;
      const z = zoomRef.current;
      if (!el || !z) return;
      const l = layoutRef.current;
      const w = l.width + PAD.l + PAD.r;
      const h = l.height + PAD.t + PAD.b;
      const k = Math.max(0.2, Math.min(1.15, el.clientWidth / w, el.clientHeight / h));
      const t = zoomIdentity.translate((el.clientWidth - w * k) / 2, (el.clientHeight - h * k) / 2).scale(k);
      const s = select(el);
      if (animate && !reducedMotion()) s.transition().duration(650).call(z.transform, t);
      else s.call(z.transform, t);
    },
    focus(id, animate = true) {
      const el = viewportRef.current;
      const z = zoomRef.current;
      const n = layoutRef.current.nodes.find((x) => x.id === id);
      if (!el || !z || !n) return;
      const k = Math.max(0.85, Math.min(1.25, el.clientWidth / 900 + 0.5));
      const t = zoomIdentity.translate(el.clientWidth / 2 - k * (PAD.l + n.x), el.clientHeight / 2 - k * (PAD.t + n.y + NODE_H / 2)).scale(k);
      if (animate && !reducedMotion()) select(el).transition().duration(700).call(z.transform, t);
      else select(el).call(z.transform, t);
    },
    zoomBy(f) {
      const el = viewportRef.current;
      if (el && zoomRef.current) select(el).transition().duration(220).call(zoomRef.current.scaleBy, f);
    },
  });

  const ready = useRef(false);
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    const el = viewportRef.current!;
    const z = zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.2, 2.5])
      // Wheel zooms only with Ctrl/⌘ (a trackpad pinch sends Ctrl), so scrolling the page never gets stuck
      // on the tree. Touch: one finger pans, two fingers pinch. Drags starting on a control do not pan.
      .filter((e: Event & { button?: number; ctrlKey?: boolean; metaKey?: boolean }) => {
        if (e.type === "wheel") return !!(e.ctrlKey || e.metaKey);
        if (e.button) return false;
        return !(e.target as Element).closest?.("[data-nopan]");
      })
      .on("zoom", (e) => {
        const t = e.transform;
        if (stageRef.current) stageRef.current.style.transform = `translate(${t.x}px, ${t.y}px) scale(${t.k})`;
      });
    select(el).call(z).on("dblclick.zoom", null);
    zoomRef.current = z;
    // Frame the tree once the viewport has its size, then honour a pending request to focus someone.
    const raf = requestAnimationFrame(() => {
      api.current.fit(false);
      // On a phone a big tree fitted whole is too small to read: start on the focus person instead.
      const l = layoutRef.current;
      if (!pendingFocus.current && Math.min(el.clientWidth / (l.width + PAD.l + PAD.r), el.clientHeight / (l.height + PAD.t + PAD.b)) < 0.45) {
        const n = l.nodes.find((x) => x.id === family.focus);
        if (n) api.current.focus(n.id, false);
      }
      ready.current = true;
      if (pendingFocus.current) api.current.focus(pendingFocus.current);
    });
    return () => {
      cancelAnimationFrame(raf);
      select(el).on(".zoom", null);
    };
    // The tree remounts for every family, so the focus is fixed for this instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!focusRequest) return;
    pendingFocus.current = focusRequest.id;
    if (ready.current) api.current.focus(focusRequest.id);
  }, [focusRequest]);

  function control(kind: (typeof CONTROLS)[number][0]) {
    if (kind === "in") api.current.zoomBy(1.3);
    else if (kind === "out") api.current.zoomBy(1 / 1.3);
    else if (kind === "fit") api.current.fit(true);
    else if (kind === "focus") api.current.focus(selected ?? family.focus);
    else {
      onSelect(null);
      api.current.fit(true);
    }
  }

  const universeChip = universe.short;
  const selectedLabels = highlight && !highlight.chain;

  return (
    <div className="relative">
      <div
        ref={viewportRef}
        className="lineage-viewport border-line relative h-[62svh] min-h-[420px] cursor-grab touch-none overflow-hidden rounded-[var(--radius-lg)] border select-none active:cursor-grabbing lg:h-[680px]"
        data-testid="lineage-tree"
        data-family={family.id}
        style={{ ["--uc" as string]: universe.color }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onSelect(null);
        }}
      >
        <div ref={stageRef} className="absolute top-0 left-0 origin-top-left" style={{ width: layout.width + PAD.l + PAD.r, height: layout.height + PAD.t + PAD.b }}>
          {/* Generation bands */}
          {layout.rows.map((row) => (
            <div
              key={row.gen}
              aria-hidden
              className="lineage-band absolute right-0 left-0"
              style={{ top: PAD.t + row.y - 26, height: NODE_H + 40 }}
              onClick={() => onSelect(null)}
            >
              <div className="absolute top-3 left-5 w-[112px]">
                <p className="eyebrow text-[10px] text-[var(--uc)]">Gen {ROMAN[row.gen] ?? row.gen + 1}</p>
                <p className="text-muted mt-0.5 text-xs leading-tight">{generationName(row.relative)}</p>
              </div>
            </div>
          ))}

          {/* Relationship lines */}
          <svg
            key={`edges-${family.id}`}
            className="pointer-events-none absolute top-0 left-0 overflow-visible"
            width={layout.width + PAD.l + PAD.r}
            height={layout.height + PAD.t + PAD.b}
            aria-hidden
          >
            <g transform={`translate(${PAD.l} ${PAD.t})`}>
              {layout.edges
                .filter((e) => !hiddenStyles.has(e.style))
                .map((e) => {
                  const look = EDGE_LOOK[e.style];
                  const on = edgeOn(e.people, e.descent);
                  return (
                    <g key={e.id} className="lineage-edge" data-style={e.style} data-on={on === null ? undefined : on ? "true" : "false"}>
                      {(look.glow || on) && <path d={e.d} fill="none" stroke={look.color} strokeWidth={look.width + 6} strokeOpacity={0.14} strokeLinecap="round" />}
                      <path
                        d={e.d}
                        fill="none"
                        stroke={look.color}
                        strokeWidth={on ? look.width + 0.8 : look.width}
                        strokeDasharray={look.dash}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  );
                })}
            </g>
          </svg>

          {/* Relationship labels for the selected person's lines */}
          {selectedLabels &&
            layout.edges
              .filter((e) => !hiddenStyles.has(e.style) && e.people.includes(selected!))
              .map((e) => (
                <span
                  key={`label-${e.id}`}
                  className="lineage-label pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap"
                  style={{ left: PAD.l + e.labelAt.x, top: PAD.t + e.labelAt.y, color: EDGE_LOOK[e.style].color }}
                >
                  {e.label}
                </span>
              ))}

          {/* People */}
          {layout.nodes.map((n) => {
            const p = people.get(n.id)!;
            const dim = highlight ? !highlight.ids.has(n.id) : false;
            const isSel = selected === n.id;
            const isCollapsed = collapsed.includes(n.id);
            const died = p.died ? projects[p.died]?.year : null;
            return (
              <div
                key={n.id}
                className={cn("lineage-node absolute top-0 left-0", dim && "opacity-35")}
                style={{ width: NODE_W, height: NODE_H, transform: `translate(${PAD.l + n.x - NODE_W / 2}px, ${PAD.t + n.y}px)` }}
                data-person={n.id}
              >
                <div className="lineage-node-in h-full" style={{ animationDelay: `${n.gen * 90}ms` }}>
                  <button
                    type="button"
                    aria-pressed={isSel}
                    aria-label={`${p.name}${p.alias ? `, ${p.alias}` : ""}`}
                    onClick={() => onSelect(isSel ? null : n.id)}
                    className="group flex h-full w-full flex-col items-center rounded-[var(--radius)] px-1.5 pt-2 text-center outline-none"
                  >
                    <span
                      className={cn("lineage-portrait relative block rounded-full transition-[box-shadow,transform] duration-300 group-hover:scale-[1.04]", isSel && "is-selected")}
                      style={{ width: PORTRAIT_R * 2, height: PORTRAIT_R * 2, marginTop: PORTRAIT_Y - PORTRAIT_R - 8 }}
                    >
                      <CharacterPicture person={p} color={universe.color} size={PORTRAIT_R * 2} className={cn("size-full text-[13px]", p.died && "lineage-departed")} />
                    </span>
                    <span className="mt-2 line-clamp-2 text-[13px] leading-tight font-semibold group-hover:text-white">{p.name}</span>
                    {p.alias && <span className="text-dim mt-0.5 line-clamp-1 text-[11px] leading-tight">{p.alias}</span>}
                    <span className="text-dim mt-1 text-[10px] tracking-wide uppercase">
                      <span style={{ color: universe.color }}>{universeChip}</span>
                      {p.died && <> · † {died ?? "died"}</>}
                    </span>
                  </button>
                  {hasBranch.has(n.id) && (
                    <button
                      type="button"
                      data-nopan
                      onClick={() => onToggleCollapse(n.id)}
                      aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${p.name}'s descendants`}
                      aria-expanded={!isCollapsed}
                      title={isCollapsed ? `Show ${hiddenCount.get(n.id)} hidden` : "Collapse this branch"}
                      className="lineage-toggle hit-44 absolute grid place-items-center rounded-full text-[11px] font-bold"
                      style={{ left: NODE_W / 2 + PORTRAIT_R - 14, top: PORTRAIT_Y + PORTRAIT_R - 16 }}
                    >
                      {isCollapsed ? `+${hiddenCount.get(n.id) || ""}` : <Minus className="size-3" />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Camera controls */}
        <div className="glass absolute top-3 right-3 flex flex-col p-1" data-nopan>
          {CONTROLS.map(([kind, label]) => (
            <button key={kind} type="button" onClick={() => control(kind)} aria-label={label} title={label} className="text-muted hover:text-fg hit-44 grid size-8 place-items-center rounded-md hover:bg-white/5">
              {kind === "in" ? <Plus className="size-4" /> : kind === "out" ? <Minus className="size-4" /> : kind === "fit" ? <Maximize2 className="size-4" /> : kind === "focus" ? <Crosshair className="size-4" /> : <RotateCcw className="size-4" />}
            </button>
          ))}
        </div>
        <p className="text-dim pointer-events-none absolute bottom-3 left-4 hidden text-[11px] sm:block">
          Drag to pan · Ctrl/⌘ + scroll or pinch to zoom · Click a person for details
        </p>
        <p className="text-dim pointer-events-none absolute bottom-3 left-4 text-[11px] sm:hidden">Drag to pan · Pinch to zoom · Tap a person</p>
      </div>
    </div>
  );
}

const CONTROLS = [
  ["in", "Zoom in"],
  ["out", "Zoom out"],
  ["fit", "Fit whole tree"],
  ["focus", "Focus selected"],
  ["reset", "Reset camera"],
] as const;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Small sample of a line style, for the legend. */
export function EdgeSample({ style }: { style: EdgeStyle }) {
  const look = EDGE_LOOK[style];
  return (
    <svg width="34" height="12" aria-hidden className="shrink-0 overflow-visible">
      {look.glow && <path d="M 2 6 H 32" stroke={look.color} strokeWidth={look.width + 5} strokeOpacity={0.18} strokeLinecap="round" />}
      {style === "marriage" ? (
        <path d="M 2 3.5 H 32 M 2 8.5 H 32" stroke={look.color} strokeWidth={look.width} />
      ) : style === "sibling" ? (
        <path d="M 3 11 C 3 1 31 1 31 11" fill="none" stroke={look.color} strokeWidth={look.width} />
      ) : (
        <path d="M 2 6 H 32" stroke={look.color} strokeWidth={look.width} strokeDasharray={look.dash} strokeLinecap="round" />
      )}
    </svg>
  );
}
