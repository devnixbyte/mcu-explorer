"use client";

import { Check, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { byRelease } from "@/lib/derive";
import type { Project } from "@/lib/schema";
import { posterSrc } from "@/lib/artwork";
import { cn } from "@/lib/utils";
import { RELEVANCE_DEFINITION, RELEVANCE_LABEL, type Relevance } from "@/lib/watch/plan";

export const RELEVANCE_COLOR: Record<Relevance, string> = {
  essential: "var(--accent)",
  recommended: "var(--gold)",
  optional: "var(--text-dim)",
};

export function RelevanceBadge({ relevance, className }: { relevance: Relevance; className?: string }) {
  const c = RELEVANCE_COLOR[relevance];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase", className)}
      style={{ color: c }}
      title={RELEVANCE_DEFINITION[relevance]}
    >
      <span className="size-1.5 rounded-full" style={{ background: c }} />
      {RELEVANCE_LABEL[relevance]}
    </span>
  );
}

/** Debounced value, for search boxes. */
export function useDebounced<T>(value: T, ms = 150): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Searchable project picker (combobox): type to filter, arrows to move, Enter to choose. */
export function ProjectPicker({
  projects,
  onPick,
  exclude,
  label,
  placeholder = "Search films and series…",
}: {
  projects: Project[];
  onPick: (id: string) => void;
  exclude?: ReadonlySet<string>;
  label: string;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = useDebounced(query, 120);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const sorted = useMemo(() => [...projects].sort(byRelease).reverse(), [projects]);
  const results = useMemo(() => {
    const f = fold(q.trim());
    return sorted.filter((p) => !exclude?.has(p.id) && (!f || fold(p.title).includes(f))).slice(0, 8);
  }, [sorted, q, exclude]);
  const choose = (p: Project) => {
    onPick(p.id);
    setQuery("");
    setOpen(false);
  };
  return (
    <div
      ref={box}
      className="relative"
      onBlur={(e) => !box.current?.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <Search className="text-dim pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
      <input
        className="field !pl-8"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        placeholder={placeholder}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open && results[active]) {
            e.preventDefault();
            choose(results[active]);
          } else if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="glass absolute inset-x-0 top-full z-40 mt-1 max-h-72 overflow-y-auto p-1"
          data-lenis-prevent
        >
          {results.length === 0 && <li className="text-dim px-3 py-2 text-xs">No matching titles.</li>}
          {results.map((p, i) => {
            const thumb = posterSrc(p.id, "thumb");
            return (
              <li key={p.id} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm",
                    i === active ? "bg-white/[0.07]" : "hover:bg-white/[0.04]",
                  )}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(p)}
                >
                  <span className="bg-surface-2 h-9 w-6 shrink-0 overflow-hidden rounded">
                    {thumb && (
                      // eslint-disable-next-line @next/next/no-img-element -- 96 px local thumbnail
                      <img src={thumb} alt="" loading="lazy" className="size-full object-cover" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{p.title}</span>
                  <span className="text-dim font-mono text-[11px]">{p.release?.slice(0, 4) ?? "TBA"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Two-step button for destructive actions: the first press asks, the second confirms. */
export function ConfirmButton({
  children,
  confirm,
  onConfirm,
  disabled,
  className,
}: {
  children: React.ReactNode;
  confirm: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className={className ?? "chip"} disabled={disabled} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  return (
    <span role="alertdialog" aria-label={confirm} className="border-accent/50 bg-accent-soft inline-flex flex-wrap items-center gap-2 rounded-[10px] border px-2.5 py-1.5 text-xs">
      <span>{confirm}</span>
      <button
        type="button"
        className="bg-accent rounded-md px-2 py-0.5 font-medium text-white"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        Confirm
      </button>
      <button type="button" className="text-muted hover:text-fg" onClick={() => setAsking(false)} autoFocus>
        Cancel
      </button>
    </span>
  );
}

/** Round watched control; `fraction` between 0 and 1 draws partial series progress. */
export function WatchCheck({
  fraction,
  onClick,
  label,
  disabled,
  size = 36,
}: {
  fraction: number;
  onClick: () => void;
  label: string;
  disabled?: boolean;
  size?: number;
}) {
  const r = size / 2 - 2.5;
  const c = 2 * Math.PI * r;
  const done = fraction >= 1;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done ? true : fraction > 0 ? "mixed" : false}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "hit-44 relative grid shrink-0 place-items-center rounded-full transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-30",
        done && "wg-pop",
      )}
      style={{ width: size, height: size }}
    >
      <svg className="absolute inset-0 -rotate-90" viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill={done ? "var(--accent)" : "transparent"} stroke="var(--line-strong)" strokeWidth={2} />
        {fraction > 0 && !done && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2.5}
            strokeDasharray={`${c * fraction} ${c}`}
            strokeLinecap="round"
            className="transition-[stroke-dasharray] duration-500"
          />
        )}
      </svg>
      <Check className={cn("relative size-4", done ? "text-white" : "text-dim")} />
    </button>
  );
}
