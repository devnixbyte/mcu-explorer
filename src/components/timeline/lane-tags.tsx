"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { useImperativeHandle, useRef, type Ref } from "react";
import { cn } from "@/lib/utils";

export interface LaneTagsHandle {
  /** Move the tags to match the current view (drawing y → screen y). */
  update: (v: { y0: number; y1: number; k: number }) => void;
}

export interface LaneTag {
  universe: string;
  name: string;
  color: string;
  lane: number;
  level: number;
  count: number;
  folded: boolean;
  /** Official Earth number, or null (then none is shown: numbers are never guessed). */
  earth: string | null;
}

/**
 * Lane names pinned to the canvas edge, level with their lanes, so every lane stays identifiable at
 * any zoom or pan; styled and split like the universe tags on the Universe map (name: show only
 * this universe; icon: fold or unfold the lane). Positions are written straight to the DOM on each
 * zoom frame.
 */
export function LaneTags({
  lanes,
  left,
  selected,
  onPick,
  onFold,
  ref,
}: {
  lanes: LaneTag[];
  /** Pixels from the canvas's left edge (clear of the sidebar). */
  left: number;
  selected: string | null;
  onPick: (u: string) => void;
  onFold: (u: string) => void;
  ref?: Ref<LaneTagsHandle>;
}) {
  const items = useRef<Map<string, HTMLDivElement>>(new Map());
  const box = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    update({ y0, k }) {
      const h = box.current?.clientHeight ?? 0;
      const placed: number[] = [];
      for (const l of [...lanes].sort((a, b) => a.level - b.level)) {
        const el = items.current.get(l.universe);
        if (!el) continue;
        const y = (l.lane - y0) * k;
        // Hidden off-screen, where it would overprint a more important lane's tag, and (like the
        // lane itself) for secondary lanes when zoomed out.
        const hide = y < 96 || y > h - 64 || (l.level === 3 && k < 0.5) || placed.some((p) => Math.abs(p - y) < 22);
        if (!hide) placed.push(y);
        el.style.transform = `translateY(${(y - 12).toFixed(1)}px)`;
        el.style.opacity = hide ? "0" : "1";
        el.style.pointerEvents = hide ? "none" : "auto";
        // Off-screen tags leave the tab order and the accessibility tree too.
        el.style.visibility = hide ? "hidden" : "visible";
      }
    },
  }));
  return (
    <div ref={box} className="pointer-events-none absolute inset-y-0 z-[5] transition-[left] duration-300" style={{ left }} aria-label="Lanes">
      {lanes.map((l) => (
        <div
          key={l.universe}
          ref={(el) => {
            if (el) items.current.set(l.universe, el);
            else items.current.delete(l.universe);
          }}
          className={cn(
            "absolute top-0 left-3 flex h-6 items-center overflow-hidden rounded-full border bg-raised/90 text-[11px] font-semibold whitespace-nowrap shadow-[0_4px_20px_rgb(0_0_0/0.5)] backdrop-blur transition-[opacity,visibility] duration-200",
            selected === l.universe && "ring-accent ring-1",
          )}
          style={{ opacity: 0, visibility: "hidden", borderColor: `${l.color}88` }}
          data-lane-tag={l.universe}
        >
          <button
            type="button"
            className="flex max-w-[8.5rem] items-center gap-1.5 py-1 pr-2 pl-2.5 hover:bg-white/5 sm:max-w-[13rem] pointer-coarse:min-h-11"
            title={selected === l.universe ? "Show every universe again" : `Show only ${l.name}`}
            aria-label={`${selected === l.universe ? "Show every universe" : `Show only ${l.earth ? `${l.earth} ` : ""}${l.name}`}, ${l.count} projects`}
            aria-pressed={selected === l.universe}
            onClick={() => onPick(l.universe)}
          >
            <span className="size-2 shrink-0 rounded-full" style={{ background: l.color }} />
            {l.earth && <span className="shrink-0 font-mono text-[10px] tracking-wide whitespace-nowrap text-white/80">{l.earth}</span>}
            <span className="truncate" style={{ color: l.color }}>
              {l.name}
            </span>
            <span className="text-dim tabular-nums">{l.count}</span>
          </button>
          <button
            type="button"
            className="text-dim hover:text-fg border-l border-white/10 py-1 pr-2 pl-1.5 hover:bg-white/5 pointer-coarse:hidden"
            title={l.folded ? "Unfold this lane" : "Fold this lane"}
            aria-label={`${l.folded ? "Unfold" : "Fold"} ${l.name}`}
            aria-expanded={!l.folded}
            onClick={() => onFold(l.universe)}
          >
            {l.folded ? <Maximize2 className="size-3" /> : <Minimize2 className="size-3" />}
          </button>
        </div>
      ))}
    </div>
  );
}
