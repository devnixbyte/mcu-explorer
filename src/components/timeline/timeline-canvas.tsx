"use client";

import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export interface CanvasHandle {
  /** Fit the given drawing rectangle into the area not covered by panels. */
  fit: (box: { x0: number; y0: number; x1: number; y1: number }, animate?: boolean) => void;
  /** Centre on a drawing point at the given zoom. */
  focus: (x: number, y: number, k?: number) => void;
  zoomBy: (factor: number) => void;
}

/** Areas of the canvas covered by floating panels (sidebar, detail panel), in pixels. */
export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Zoom level of detail: far shows lanes and major records; mid every record; near the detail. */
export type Detail = "far" | "mid" | "near";
export const detailOf = (k: number): Detail => (k < 0.5 ? "far" : k < 1.25 ? "mid" : "near");

/**
 * Pannable, zoomable SVG surface. The zoom transform is written straight to the DOM (no React
 * re-render per frame); `data-detail` drives which labels show. Toggling the sidebar or a panel
 * changes only the insets used for framing, never the current zoom.
 */
export function TimelineCanvas({
  children,
  label,
  insets,
  ref,
  onBackground,
  onReady,
  onZoom,
}: {
  children: React.ReactNode;
  label: string;
  insets: Insets;
  ref?: Ref<CanvasHandle>;
  onBackground?: () => void;
  /** Called once this surface is mounted and measurable, e.g. to frame the drawing. */
  onReady?: () => void;
  /** Visible drawing rectangle after every zoom or pan (at most once per frame). */
  onZoom?: (view: { x0: number; x1: number; y0: number; y1: number; k: number }) => void;
}) {
  const readyRef = useRef(onReady);
  const zoomCb = useRef(onZoom);
  const insetsRef = useRef(insets);
  useEffect(() => {
    readyRef.current = onReady;
    zoomCb.current = onZoom;
    insetsRef.current = insets;
  });
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  useEffect(() => {
    const el = svgRef.current!;
    const svg = select(el);
    let pending = 0;
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.08, 7])
      // Wheel always zooms; a drag that starts on a record or a lane tag does not pan, so clicking
      // them never nudges the camera.
      .filter((e: Event & { button?: number; ctrlKey?: boolean }) => {
        if (e.type === "wheel") return true;
        if (e.ctrlKey || e.button) return false;
        return !(e.target as Element).closest?.("[data-nopan]");
      })
      .on("zoom", (e) => {
        const t = e.transform;
        gRef.current?.setAttribute("transform", t.toString());
        el.dataset.detail = detailOf(t.k);
        if (!pending)
          pending = requestAnimationFrame(() => {
            pending = 0;
            zoomCb.current?.({ x0: -t.x / t.k, x1: (el.clientWidth - t.x) / t.k, y0: -t.y / t.k, y1: (el.clientHeight - t.y) / t.k, k: t.k });
          });
      });
    svg.call(z).on("dblclick.zoom", null);
    zoomRef.current = z;
    // Wait a frame so layout (and the canvas size) has settled before framing.
    const raf = requestAnimationFrame(() => readyRef.current?.());
    // Keep the readouts in step when the canvas is resized (window, sidebar, panels).
    const ro = new ResizeObserver(() => z.translateBy(svg, 0, 0));
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(pending);
      ro.disconnect();
      svg.on(".zoom", null);
    };
  }, []);

  useImperativeHandle(ref, () => ({
    fit(box, animate = true) {
      const svg = svgRef.current;
      if (!svg || !zoomRef.current) return;
      const i = insetsRef.current;
      const w = Math.max(svg.clientWidth - i.left - i.right, 120);
      const h = Math.max(svg.clientHeight - i.top - i.bottom, 120);
      const k = Math.min(w / Math.max(box.x1 - box.x0, 1), h / Math.max(box.y1 - box.y0, 1));
      const t = zoomIdentity.translate(i.left + w / 2 - (k * (box.x0 + box.x1)) / 2, i.top + h / 2 - (k * (box.y0 + box.y1)) / 2).scale(k);
      const s = select(svg);
      if (animate) s.transition().duration(600).call(zoomRef.current.transform, t);
      else s.call(zoomRef.current.transform, t);
    },
    focus(x, y, k = 1.6) {
      const svg = svgRef.current;
      if (!svg || !zoomRef.current) return;
      const i = insetsRef.current;
      const cx = i.left + (svg.clientWidth - i.left - i.right) / 2;
      const cy = i.top + (svg.clientHeight - i.top - i.bottom) / 2;
      const t = zoomIdentity.translate(cx - k * x, cy - k * y).scale(k);
      select(svg).transition().duration(650).call(zoomRef.current.transform, t);
    },
    zoomBy(f) {
      const svg = svgRef.current;
      if (!svg || !zoomRef.current) return;
      select(svg).transition().duration(220).call(zoomRef.current.scaleBy, f);
    },
  }));

  return (
    <svg
      ref={svgRef}
      className="tl-svg absolute inset-0 size-full touch-none"
      data-detail="mid"
      role="application"
      aria-label={label}
      data-testid="timeline-canvas"
      onClick={(e) => {
        if (e.target === svgRef.current) onBackground?.();
      }}
    >
      <defs>
        <filter id="tl-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <clipPath id="tl-clip-circle" clipPathUnits="objectBoundingBox">
          <circle cx="0.5" cy="0.5" r="0.5" />
        </clipPath>
      </defs>
      <g ref={gRef}>{children}</g>
    </svg>
  );
}
