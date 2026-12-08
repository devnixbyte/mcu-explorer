"use client";

import { memo } from "react";
import type { TimelineEvent } from "@/lib/timeline/layout";
import { cn } from "@/lib/utils";

export type NodeState = "normal" | "selected" | "related" | "dim";
const ACCENT = "#e54855";

/**
 * One record on its lane, styled like the nodes on the Universe map: a circular poster in a ring of
 * its universe's colour (dashed when not yet released), red when selected. Labels, dates and
 * episode ticks are revealed by zoom level (see `.tl-svg[data-detail]` in timeline.css).
 */
export const RecordNode = memo(function RecordNode({
  e,
  image,
  color,
  state,
  episodes,
  onHover,
  onSelect,
}: {
  e: TimelineEvent;
  /** Poster artwork; omitted when posters are switched off. */
  image?: string;
  color: string;
  state: NodeState;
  /** Draw the episode tick ring on series records. */
  episodes?: boolean;
  onHover: (e: TimelineEvent | null, x?: number, y?: number) => void;
  onSelect: (e: TimelineEvent) => void;
}) {
  const r = e.r;
  const label = e.episode
    ? `${e.project.title}, season ${e.episode.season} episode ${e.episode.number}: ${e.episode.title}`
    : `${e.project.title}, ${e.stamp}`;
  const selected = state === "selected";
  const handlers = {
    tabIndex: 0,
    role: "button",
    "aria-label": label,
    "aria-pressed": selected,
    "data-nopan": true,
    "data-record": e.id,
    onPointerEnter: (ev: React.PointerEvent) => onHover(e, ev.clientX, ev.clientY),
    onPointerLeave: () => onHover(null),
    onFocus: (ev: React.FocusEvent) => {
      const b = (ev.currentTarget as Element).getBoundingClientRect();
      onHover(e, b.left + b.width / 2, b.top);
    },
    onBlur: () => onHover(null),
    onClick: (ev: React.MouseEvent) => {
      ev.stopPropagation();
      onSelect(e);
    },
    onKeyDown: (ev: React.KeyboardEvent) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        onSelect(e);
      }
    },
  } as const;

  if (e.episode)
    return (
      <g className={cn("tl-node transition-opacity", state === "dim" && "opacity-20")} transform={`translate(${e.x.toFixed(1)},${e.y.toFixed(1)})`} {...handlers}>
        <circle r={7} fill="transparent" />
        {/* A finger-sized tap area on touch screens (see .tl-hit in timeline.css). */}
        <circle className="tl-hit" r={22} fill="transparent" />
        <circle r={selected ? 4.5 : r} fill={e.upcoming ? "#10121a" : color} stroke={selected ? ACCENT : color} strokeWidth={selected ? 2 : 1} strokeDasharray={e.upcoming ? "1.5 1.5" : undefined} />
      </g>
    );

  const ticks = episodes && e.episodes ? Math.min(e.episodes.total, 40) : 0;
  return (
    <g
      className={cn("tl-node transition-opacity", e.major ? "tl-major" : "tl-minor", state === "dim" && "opacity-20", selected && "tl-selected")}
      transform={`translate(${e.x.toFixed(1)},${e.y.toFixed(1)})${selected ? " scale(1.3)" : ""}`}
      {...handlers}
    >
      {(selected || state === "related") && <circle r={r + 10} fill={selected ? ACCENT : color} opacity={selected ? 0.35 : 0.2} filter="url(#tl-glow)" />}
      <circle r={r} fill="#10121a" />
      {image && <image className="tl-art" href={image} x={-r} y={-r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMin slice" clipPath="url(#tl-clip-circle)" opacity={e.upcoming ? 0.7 : 1} />}
      <circle className={image ? "tl-pip" : undefined} r={r * 0.42} fill={color} />
      <circle
        className="tl-ring"
        r={r}
        fill="none"
        stroke={selected ? ACCENT : color}
        strokeWidth={selected ? 2.4 : e.major ? 2 : 1.4}
        strokeDasharray={e.upcoming ? "3 2.2" : e.crossing ? "2 2" : undefined}
      />
      {ticks > 0 && (
        // One tick per episode around the record; filled ticks have aired.
        <g className="tl-ep-ring" aria-hidden>
          {Array.from({ length: ticks }, (_, i) => {
            const a = (i / ticks) * Math.PI * 2 - Math.PI / 2;
            const rr = r + 5;
            const aired = i < e.episodes!.released;
            return <circle key={i} cx={(Math.cos(a) * rr).toFixed(2)} cy={(Math.sin(a) * rr).toFixed(2)} r={1.1} fill={aired ? color : "none"} stroke={color} strokeWidth={0.5} />;
          })}
        </g>
      )}
      <g className={`tl-lbl tl-l${e.label.level}`} transform={`translate(${e.label.dx},${e.label.dy})`}>
        <text textAnchor={e.label.anchor} fontSize={9.5} fontWeight={600} wordSpacing={1.5} fill="#f1f1f4" style={{ paintOrder: "stroke", stroke: "#090a0f", strokeWidth: 3 }}>
          {e.project.title.length > 26 ? `${e.project.title.slice(0, 25)}…` : e.project.title}
        </text>
        <text className="tl-date" y={e.label.dy < 0 ? -10 : 10} textAnchor={e.label.anchor} fontSize={8} wordSpacing={1.2} fill="#a3a3b2" style={{ paintOrder: "stroke", stroke: "#090a0f", strokeWidth: 3 }}>
          {e.stamp}
          {e.episodes ? ` · ${e.episodes.released}/${e.episodes.total} episodes` : ""}
        </text>
      </g>
    </g>
  );
});
