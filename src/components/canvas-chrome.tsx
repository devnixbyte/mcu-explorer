"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

/** Width of the floating control sidebar (Tailwind w-80) plus its 16px margin. */
export const SIDEBAR_INSET = 336;

/**
 * The shared backdrop of the Universe and Timeline canvases: a faint nebula glow and a sparse
 * starfield behind the visualization.
 */
export function SpaceBackdrop() {
  return (
    <>
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(55% 45% at 52% 48%, rgb(229 72 85 / 0.10), transparent 70%), radial-gradient(40% 35% at 85% 15%, rgb(120 90 255 / 0.08), transparent 70%), radial-gradient(35% 30% at 15% 85%, rgb(56 189 248 / 0.06), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            "radial-gradient(1px 1px at 12% 18%, #fff8, transparent), radial-gradient(1px 1px at 27% 64%, #fff6, transparent), radial-gradient(1.5px 1.5px at 44% 32%, #fff5, transparent), radial-gradient(1px 1px at 63% 78%, #fff7, transparent), radial-gradient(1px 1px at 71% 22%, #fff5, transparent), radial-gradient(1.5px 1.5px at 88% 54%, #fff6, transparent), radial-gradient(1px 1px at 93% 88%, #fff4, transparent), radial-gradient(1px 1px at 6% 72%, #fff5, transparent)",
          backgroundSize: "640px 480px",
        }}
      />
    </>
  );
}

/** A square icon button in a glass control column (zoom, fit …). */
export function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="text-muted hover:text-fg grid size-9 place-items-center hover:bg-white/5 pointer-coarse:size-11">
      {children}
    </button>
  );
}

/**
 * The hide/show handle where the sidebar meets the canvas (wide screens only; narrow screens use
 * the drawer). It rides the sidebar's edge and stays at the canvas edge when the sidebar is hidden.
 * Ctrl/⌘ + B toggles it from the keyboard too.
 */
export function SidebarHandle({ open, onToggle, controls }: { open: boolean; onToggle: () => void; controls: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b" && window.innerWidth >= 1024) {
        e.preventDefault();
        onToggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onToggle]);
  const label = open ? "Hide sidebar" : "Show sidebar";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={open}
      aria-controls={controls}
      title={`${label} (Ctrl+B)`}
      data-testid="sidebar-toggle"
      className={cn(
        "glass group absolute top-1/2 z-40 hidden h-14 w-5 -translate-y-1/2 place-items-center !rounded-l-none !rounded-r-lg lg:grid",
        "text-muted hover:text-fg hover:border-accent/60 transition-[left,color,border-color] duration-300 ease-out",
      )}
      style={{ left: open ? SIDEBAR_INSET : 0 }}
    >
      {open ? <ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" /> : <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />}
    </button>
  );
}

/** Classes for the floating sidebar: a drawer on narrow screens, a collapsible column on wide ones. */
export function sidebarClass(open: boolean, drawerOpen: boolean) {
  return cn(
    "glass absolute z-30 flex flex-col gap-5 overflow-y-auto p-4 transition-[transform,opacity] duration-300 ease-out",
    "inset-x-2 top-2 bottom-2 lg:inset-x-auto lg:top-4 lg:bottom-4 lg:left-4 lg:w-80",
    drawerOpen ? "flex" : "hidden lg:flex",
    !open && "lg:pointer-events-none lg:-translate-x-[calc(100%+2rem)] lg:opacity-0",
  );
}
