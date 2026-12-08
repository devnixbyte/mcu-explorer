"use client";

import { memo, useMemo } from "react";
import { CONNECTION_COLOR } from "@/lib/derive";
import type { Junction, Lane, TimelineEvent, TimelineLayout } from "@/lib/timeline/layout";
import type { Connections } from "@/lib/timeline/settings";
import { cn } from "@/lib/utils";
import { RecordNode, type NodeState } from "./record-node";

export interface Highlight {
  selected: string | null;
  related: Set<string>;
  universes: Set<string>;
}

/** An isolated universe: the universe itself, and the universes it has crossings with. */
export interface Focus {
  universe: string;
  linked: Set<string>;
}

export interface DrawOptions {
  connections: Connections;
  artwork: boolean;
  episodes: boolean;
}

export function nodeState(e: TimelineEvent, h: Highlight): NodeState {
  if (h.selected === null) return "normal";
  if (e.id === h.selected) return "selected";
  return h.related.has(e.id) ? "related" : "dim";
}

/** Opacity of a lane under the current selection / isolation. */
export function laneOpacity(u: string, h: Highlight, focus: Focus | null) {
  if (h.selected !== null) return h.universes.has(u) ? 1 : 0.18;
  if (!focus) return 1;
  return u === focus.universe ? 1 : focus.linked.has(u) ? 0.55 : 0.12;
}

export function junctionVisible(j: Junction, connections: Connections, on: boolean) {
  if (on) return true;
  return connections === "all" || (connections === "official" && j.official);
}

/**
 * The timeline drawing: year grid, one lane per universe, crossings between records, branch
 * points and the records themselves (lane names are pinned to the canvas edge by LaneTags). Layers are drawn lanes → crossings → markers so
 * records always sit on top.
 */
export const LanesView = memo(function LanesView({
  layout,
  images,
  highlight,
  focus,
  options,
  collapsed,
  onHover,
  onSelect,
}: {
  layout: TimelineLayout;
  images: Record<string, string>;
  highlight: Highlight;
  focus: Focus | null;
  options: DrawOptions;
  collapsed: Set<string>;
  onHover: (e: TimelineEvent | null, x?: number, y?: number) => void;
  onSelect: (e: TimelineEvent) => void;
}) {
  const { strands, junctions, ticks, width, top, bottom } = layout;
  const sel = highlight.selected;
  const colorOf = new Map(strands.map((s) => [s.universe, s.color]));
  const universeOf = useMemo(() => new Map(strands.flatMap((s) => s.events.map((e) => [e.id, s.universe] as const))), [strands]);
  const levelOf = new Map(strands.map((s) => [s.universe, s.level]));
  // Secondary lanes and their records appear from medium zoom (see .tl-lvl3 in timeline.css).
  const lvl = (s: Lane) => (s.level === 3 ? "tl-lvl3" : undefined);
  const gridTop = top + 30;
  const gridBottom = bottom - 30;

  return (
    <g>
      {/* Year grid */}
      <g aria-hidden>
        {ticks.map((t, i) => (
          <g key={t.label + i}>
            <line x1={t.x} x2={t.x} y1={gridTop} y2={gridBottom} stroke="#ffffff" strokeOpacity={0.05} />
            <text x={t.x + 5} y={gridTop + 4} fontSize={11} fontWeight={600} fill="#6e6e7c">
              {t.label}
            </text>
            <text x={t.x + 5} y={gridBottom} fontSize={10} fill="#4b4b57">
              {t.label}
            </text>
          </g>
        ))}
        <line x1={0} x2={width} y1={gridTop + 12} y2={gridTop + 12} stroke="#ffffff" strokeOpacity={0.06} />
      </g>

      {/* Layer 1: lanes */}
      {strands.map((s) => (
        <g key={s.universe} opacity={laneOpacity(s.universe, highlight, focus)} className={cn("transition-opacity", lvl(s))} data-strand={s.universe} data-level={s.level}>
          {!s.main && <line x1={s.x0 - 8} x2={s.split ? s.split.x + s.split.length : s.x0} y1={s.lane} y2={s.lane} stroke={s.color} strokeOpacity={0.2} strokeDasharray="1 5" aria-hidden />}
          {s.main && <path d={s.path} fill="none" stroke={s.color} strokeWidth={10} opacity={0.12} filter="url(#tl-glow)" />}
          <path
            d={s.path}
            fill="none"
            stroke={s.color}
            strokeWidth={s.main ? 2.6 : s.level === 2 ? 1.6 : 1}
            strokeOpacity={s.main ? 0.95 : s.official ? 0.75 : 0.5}
            strokeDasharray={s.official ? undefined : "6 5"}
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Layer 2: crossings between universes */}
      <g aria-hidden data-testid="timeline-junctions">
        {junctions.map((j) => {
          const on = sel !== null && (j.from === sel || j.to === sel);
          if (!junctionVisible(j, options.connections, on)) return null;
          // A branch's own derivation is drawn by the branch; highlight it only when selected.
          if (j.role === "split" && !on) return null;
          const inFocus = !focus || universeOf.get(j.from) === focus.universe || universeOf.get(j.to) === focus.universe;
          const theory = j.confidence === "fan-theory";
          const opacity = sel !== null ? (on ? 1 : 0.05) : inFocus ? 1 : 0.06;
          const color = CONNECTION_COLOR[j.type];
          return (
            <g
              key={j.id}
              opacity={opacity}
              className={cn(
                "transition-opacity",
                !on && !j.official && (theory ? "tl-j-theory" : "tl-j-inferred"),
                !on && (levelOf.get(universeOf.get(j.from)!) === 3 || levelOf.get(universeOf.get(j.to)!) === 3) && "tl-lvl3",
              )}
              data-junction={j.official ? "official" : "inferred"}
              data-role={j.role}
            >
              {j.dormant && !on && <path d={j.dormant} fill="none" stroke={colorOf.get(j.source) ?? "#71717a"} strokeWidth={1} strokeDasharray="1.5 6" opacity={0.45} />}
              <path
                d={on ? j.trail : j.path}
                fill="none"
                stroke={color}
                strokeWidth={on ? 2.2 : focus && inFocus ? 1.6 : 1.1}
                strokeOpacity={on ? 1 : j.official ? 0.6 : theory ? 0.3 : 0.42}
                strokeDasharray={j.official ? undefined : theory ? "1.5 4" : "6 5"}
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </g>

      {/* Layer 3: branch points, origins and records */}
      {strands.map((s) => {
        const isCollapsed = collapsed.has(s.universe);
        return (
          <g key={s.universe} opacity={laneOpacity(s.universe, highlight, focus)} className={cn("transition-opacity", lvl(s))} data-strand-marks={s.universe}>
            {s.split && (
              <g transform={`translate(${s.split.x.toFixed(1)},${s.split.y.toFixed(1)})`} data-branch-point={s.split.record}>
                <circle r={7} fill="#10121a" stroke={s.color} strokeWidth={1.5} />
                <circle r={2.5} fill={s.color} />
                <text className="tl-lbl tl-l2" y={(s.lane > s.split.y ? 1 : -1) * (layout.laneStep / 2) + 3} textAnchor="middle" fontSize={8} fill="#a3a3b2" style={{ paintOrder: "stroke", stroke: "#090a0f", strokeWidth: 3 }}>
                  {s.name} branches here
                </text>
              </g>
            )}
            {s.origin === "independent" && (
              <g transform={`translate(${s.x0.toFixed(1)},${s.lane.toFixed(1)})`} aria-hidden>
                <line y1={-7} y2={7} stroke={s.color} strokeWidth={1.5} strokeOpacity={0.8} />
                <text className="tl-date" x={6} y={-10} fontSize={7.5} fill="#6e6e7c" style={{ paintOrder: "stroke", stroke: "#090a0f", strokeWidth: 3 }}>
                  {s.originLabel}
                </text>
              </g>
            )}
            {!isCollapsed &&
              s.events.map((e) => (
                <RecordNode
                  key={e.id}
                  e={e}
                  image={options.artwork && !e.episode ? images[e.project.id] : undefined}
                  color={colorOf.get(e.universe) ?? "#a3a3b2"}
                  state={nodeState(e, highlight)}
                  episodes={options.episodes}
                  onHover={onHover}
                  onSelect={onSelect}
                />
              ))}
          </g>
        );
      })}
    </g>
  );
});
