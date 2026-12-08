"use client";

import { CalendarClock, ChevronLeft, ChevronRight, Maximize2, Minus, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { releaseInstant, remaining } from "@/lib/countdown";
import { RELEASE_GROUPS, type ReleaseGroup, type UpcomingRelease } from "@/lib/upcoming-releases";
import { cn } from "@/lib/utils";

/**
 * The Universe map's upcoming-release countdown. Fully optional:
 *  - expanded: the project card with a live countdown, filters and previous/next
 *  - minimized: a small pill (calendar · UPCOMING · 12D)
 *  - hidden: gone, leaving only a small calendar button to bring it back
 *  - disabled: off entirely (turned back on from the Upcoming page)
 * The choice is remembered in this browser (mcu-explorer:upcoming-widget) and never overridden: a
 * widget the reader closed stays closed. It sits in the map's free top-right corner on wider screens
 * and as a pill under the title on phones (expanding into a bottom sheet), clear of the zoom
 * controls and filters, and steps aside while a project or character panel is open.
 */

type Mode = "expanded" | "minimized" | "hidden";
interface Prefs {
  mode: Mode | null;
  disabled: boolean;
  filter: ReleaseGroup | "all";
}
const KEY = "mcu-explorer:upcoming-widget";
const EVENT = "mcu-explorer:upcoming-widget";
const DEFAULT: Prefs = { mode: null, disabled: false, filter: "all" };
let memory: string | null = null;
let cache: { raw: string | null; value: Prefs } = { raw: null, value: DEFAULT };

function readPrefs(): Prefs {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(KEY) ?? memory;
  } catch {
    raw = memory;
  }
  if (raw === cache.raw) return cache.value;
  let value = DEFAULT;
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v && typeof v === "object")
      value = {
        mode: ["expanded", "minimized", "hidden"].includes(v.mode) ? v.mode : null,
        disabled: v.disabled === true,
        filter: v.filter === "all" || RELEASE_GROUPS.some(([g]) => g === v.filter) ? v.filter : "all",
      };
  } catch {
    value = DEFAULT;
  }
  cache = { raw, value };
  return value;
}
export function writePrefs(patch: Partial<Prefs>) {
  const raw = JSON.stringify({ ...readPrefs(), ...patch });
  memory = raw;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // Storage unavailable: kept for this visit.
  }
  window.dispatchEvent(new Event(EVENT));
}
const subscribe = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", fn);
  };
};
export const usePrefs = () => useSyncExternalStore(subscribe, readPrefs, () => null);

const wide = () => window.matchMedia("(min-width: 640px)").matches;

/** Ticks every second while a countdown is on screen, otherwise once a minute. */
function useNow(fast: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, fast ? 1000 : 60_000);
    return () => clearInterval(t);
  }, [fast]);
  return now;
}

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (r: UpcomingRelease) =>
  new Date(releaseInstant(r.date!, r.time)).toLocaleString(undefined, r.time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });

const iconButton = "text-muted hover:text-fg grid size-11 place-items-center rounded-lg transition-colors hover:bg-white/5 sm:size-8";

export function UpcomingWidget({ items, obscured = false }: { items: UpcomingRelease[]; obscured?: boolean }) {
  const prefs = usePrefs();
  const [index, setIndex] = useState(0);
  const [isWide, setIsWide] = useState(true);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 640px)");
    const fn = () => setIsWide(m.matches);
    fn();
    m.addEventListener("change", fn);
    return () => m.removeEventListener("change", fn);
  }, []);
  const mode: Mode = prefs?.mode ?? (isWide ? "expanded" : "minimized");
  const filter = prefs?.filter ?? "all";
  const now = useNow(mode === "expanded" && !obscured);

  // Released projects leave the list the moment their date arrives.
  const list = useMemo(
    () => items.filter((r) => (filter === "all" || r.group === filter) && !(r.date && releaseInstant(r.date, r.time) <= now)),
    [items, filter, now],
  );
  const nearest = list.find((r) => r.date);
  const i = Math.min(index, Math.max(0, list.length - 1));
  const item = list[i];

  if (!prefs || prefs.disabled || obscured) return null;

  const set = (m: Mode) => writePrefs({ mode: m });
  const corner = "absolute top-[7.5rem] right-3 z-20 sm:top-4 sm:right-4";

  if (mode === "hidden")
    return (
      <button type="button" onClick={() => set(wide() ? "expanded" : "minimized")} className={cn(corner, "glass grid size-11 place-items-center rounded-full sm:size-10")} aria-label="Show upcoming Marvel releases" title="Upcoming releases" data-testid="upcoming-reopen" data-graph-chrome>
        <CalendarClock className="text-accent-strong size-4" />
      </button>
    );

  if (mode === "minimized") {
    const left = nearest ? remaining(releaseInstant(nearest.date!, nearest.time), now) : null;
    return (
      <div className={cn(corner, "glass flex items-center rounded-full !bg-[rgb(14_16_23/0.92)] pr-1 text-xs")} data-testid="upcoming-pill" data-graph-chrome>
        <button type="button" onClick={() => set("expanded")} className="flex min-h-11 items-center gap-2 pl-3.5 sm:min-h-9" aria-label={`Upcoming releases${nearest ? `: ${nearest.title} in ${left!.days} days` : ""}. Expand`}>
          <CalendarClock className="text-accent-strong size-3.5" aria-hidden />
          <span className="eyebrow !text-fg">Upcoming</span>
          {left && <span className="display text-sm tabular-nums">{left.days > 0 ? `${left.days}D` : `${left.hours}H`}</span>}
          <Maximize2 className="text-dim size-3" aria-hidden />
        </button>
        <button type="button" onClick={() => set("hidden")} className={cn(iconButton, "!size-9 rounded-full")} aria-label="Close upcoming releases">
          <X className="size-3.5" />
        </button>
      </div>
    );
  }

  const left = item?.date ? remaining(releaseInstant(item.date, item.time), now) : null;
  return (
    <section
      aria-label="Upcoming Marvel releases"
      data-testid="upcoming-widget"
      data-graph-chrome
      className="glass fixed inset-x-2 bottom-2 z-40 flex max-h-[80dvh] flex-col overflow-hidden rounded-2xl !bg-[rgb(14_16_23/0.95)] shadow-[0_12px_40px_rgb(0_0_0/0.55)] sm:absolute sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-auto sm:z-20 sm:w-[21rem]"
    >
      <header className="flex items-center gap-2 py-1 pr-1 pl-3.5">
        <CalendarClock className="text-accent-strong size-4" aria-hidden />
        <p className="eyebrow !text-fg flex-1 whitespace-nowrap">Upcoming releases</p>
        <button type="button" onClick={() => set("minimized")} className={iconButton} aria-label="Minimize upcoming releases" title="Minimize">
          <Minus className="size-4" />
        </button>
        <button type="button" onClick={() => set("hidden")} className={iconButton} aria-label="Close upcoming releases" title="Close">
          <X className="size-4" />
        </button>
      </header>

      <div className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:thin]" role="group" aria-label="Filter upcoming releases">
        {([["all", "All"], ...RELEASE_GROUPS] as [ReleaseGroup | "all", string][]).map(([g, label]) => (
          <button
            key={g}
            type="button"
            className="chip min-h-9 shrink-0 !px-2 !py-1 text-[11px] sm:min-h-0"
            data-active={filter === g}
            aria-pressed={filter === g}
            onClick={() => {
              writePrefs({ filter: g });
              setIndex(0);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {!item ? (
        <p className="text-muted px-4 pb-4 text-sm">No announced {filter === "all" ? "" : `${RELEASE_GROUPS.find(([g]) => g === filter)![1].toLowerCase()} `}releases right now.</p>
      ) : (
        <div className="overflow-y-auto px-3 pb-3">
          <div className="flex gap-3">
            <Link href={`/projects/${item.id}`} className="w-[4.75rem] shrink-0" tabIndex={-1} aria-hidden>
              {item.poster ? (
                // eslint-disable-next-line @next/next/no-img-element -- local pre-sized thumbnail
                <img src={item.poster} alt="" width={76} height={114} loading="lazy" decoding="async" className="border-line aspect-[2/3] w-full rounded-lg border object-cover" />
              ) : (
                <div className="border-line grid aspect-[2/3] w-full place-items-center rounded-lg border text-center text-[9px] text-white/70" style={{ background: `linear-gradient(160deg, ${item.color}, #0b0c12)` }}>
                  No poster yet
                </div>
              )}
            </Link>
            <div className="min-w-0 flex-1">
              <h2 className="display text-xl leading-tight">
                <Link href={`/projects/${item.id}`} className="hover:text-accent-strong">
                  {item.title}
                </Link>
              </h2>
              <p className="text-dim mt-1 text-[11px]">
                {item.typeLabel} · {item.studio}
              </p>
              <p className="mt-1.5 text-xs">
                {item.date ? (
                  <span className="text-emerald-400">{localDate(item)}</span>
                ) : item.delayed ? (
                  <span className="text-gold">Delayed · date withdrawn</span>
                ) : item.window ? (
                  <span className="text-amber-300">Expected {item.window}</span>
                ) : null}
              </p>
            </div>
          </div>

          <p className="eyebrow mt-3 mb-1.5">{left ? "Releases in" : "Release date"}</p>
          {left ? (
            <div role="timer" aria-label={`${left.days} days, ${left.hours} hours until release`} className="grid grid-cols-4 gap-1.5">
              {(
                [
                  [left.days, "days"],
                  [left.hours, "hrs"],
                  [left.minutes, "min"],
                  [left.seconds, "sec"],
                ] as const
              ).map(([v, l]) => (
                <div key={l} className="border-line rounded-lg border bg-black/40 py-1 text-center">
                  <div className="display text-xl tabular-nums">{l === "days" ? v : pad(v)}</div>
                  <div className="eyebrow !text-[9px]">{l}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="display text-lg tracking-wide text-white/80">Date not announced</p>
          )}

          <div className="mt-3 flex items-center gap-1">
            <button type="button" className={iconButton} onClick={() => setIndex((i + list.length - 1) % list.length)} aria-label="Previous upcoming release" disabled={list.length < 2}>
              <ChevronLeft className="size-4" />
            </button>
            <span className="text-dim w-12 text-center text-[11px] tabular-nums" aria-live="polite">
              {i + 1} / {list.length}
            </span>
            <button type="button" className={iconButton} onClick={() => setIndex((i + 1) % list.length)} aria-label="Next upcoming release" disabled={list.length < 2}>
              <ChevronRight className="size-4" />
            </button>
            <Link href={`/projects/${item.id}`} className="bg-accent hover:bg-accent-strong ml-auto inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-semibold text-white sm:min-h-8">
              View details
            </Link>
          </div>
        </div>
      )}
      <footer className="border-line text-dim flex items-center justify-between gap-2 border-t px-3.5 py-1.5 text-[10px]">
        <span>Your time zone · official dates only</span>
        <button type="button" className="hover:text-fg min-h-9 underline-offset-2 hover:underline sm:min-h-0" onClick={() => writePrefs({ disabled: true })}>
          Turn off
        </button>
      </footer>
    </section>
  );
}

/** Turns the map countdown back on, or off (shown on the Upcoming page). */
export function UpcomingWidgetSetting() {
  const prefs = usePrefs();
  if (!prefs) return null;
  return (
    <label className="text-muted inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs sm:min-h-0">
      <input
        type="checkbox"
        className="accent-[var(--color-accent)] size-4"
        checked={!prefs.disabled}
        onChange={(e) => writePrefs(e.target.checked ? { disabled: false, mode: null } : { disabled: true })}
      />
      Show the release countdown on the Universe map
    </label>
  );
}
