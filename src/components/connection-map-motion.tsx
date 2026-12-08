"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Runs the connection map's waves only while the map is on screen and the tab is visible (the CSS
 * pauses them otherwise; reduced motion turns them off entirely).
 */
export function ConnectionMapMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const svg = ref.current?.querySelector("svg");
    if (!svg) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    const update = () => {
      svg.toggleAttribute("data-paused", !(onScreen && !document.hidden && !reduced.matches));
    };
    svg.setAttribute("data-paused", "");
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      update();
    });
    io.observe(svg);
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener("change", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", update);
    };
  }, []);
  return (
    <div ref={ref} className="overflow-x-auto" data-lenis-prevent>
      {children}
    </div>
  );
}
