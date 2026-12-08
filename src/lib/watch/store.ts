"use client";

import { useSyncExternalStore } from "react";
import type { PathId, ViewingMode } from "./plan";

/**
 * User-specific Watch Guide state, kept in this browser (the site has no user accounts), separate
 * from the shared project database. Every value is validated on read; anything unreadable falls
 * back to its default instead of breaking the page, and nothing existing is ever rewritten.
 *
 * Keys:
 *  - mcu-explorer:watched           project ids watched (unchanged from the original Watch Guide)
 *  - mcu-explorer:watched-episodes  "project:season:episode" keys watched
 *  - mcu-explorer:watch-log         most recent watches, newest first (for Continue Watching)
 *  - mcu-explorer:watch-plan        the chosen path, goal, viewing mode and options
 *  - mcu-explorer:watchlists        custom watchlists
 * When storage is unavailable (private mode), values live in memory for the visit.
 */

const EVENT = "mcu-explorer:watch-store";

function createStore<T>(key: string, fallback: T, parse: (raw: unknown) => T | null) {
  let memory: string | null = null;
  let cache: { raw: string | null; value: T } = { raw: null, value: fallback };
  const readRaw = () => {
    try {
      return window.localStorage.getItem(key) ?? memory;
    } catch {
      return memory;
    }
  };
  const get = (): T => {
    const raw = readRaw();
    if (raw === cache.raw) return cache.value;
    let value = fallback;
    if (raw !== null) {
      try {
        value = parse(JSON.parse(raw)) ?? fallback;
      } catch {
        value = fallback;
      }
    }
    cache = { raw, value };
    return value;
  };
  const set = (next: T | ((prev: T) => T)) => {
    const value = typeof next === "function" ? (next as (prev: T) => T)(get()) : next;
    const raw = JSON.stringify(value);
    memory = raw;
    try {
      window.localStorage.setItem(key, raw);
    } catch {
      // Storage unavailable: kept in memory for this visit.
    }
    window.dispatchEvent(new Event(EVENT));
  };
  const subscribe = (fn: () => void) => {
    window.addEventListener(EVENT, fn);
    window.addEventListener("storage", fn);
    return () => {
      window.removeEventListener(EVENT, fn);
      window.removeEventListener("storage", fn);
    };
  };
  const use = () => useSyncExternalStore(subscribe, get, () => fallback);
  return { get, set, use };
}

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : null);
const EMPTY: string[] = [];

export const watchedStore = createStore<string[]>("mcu-explorer:watched", EMPTY, strings);
export const episodeStore = createStore<string[]>("mcu-explorer:watched-episodes", EMPTY, strings);

export interface LogEntry {
  project: string;
  /** Episode key, when an episode was watched. */
  episode?: string;
  at: string;
}
const NO_LOG: LogEntry[] = [];
export const logStore = createStore<LogEntry[]>("mcu-explorer:watch-log", NO_LOG, (v) =>
  Array.isArray(v)
    ? v.filter((e): e is LogEntry => !!e && typeof e.project === "string" && typeof e.at === "string").slice(0, 30)
    : null,
);
export const logWatch = (project: string, episode?: string) =>
  logStore.set((log) => [{ project, episode, at: new Date().toISOString() }, ...log.filter((e) => !(e.project === project && e.episode === episode))].slice(0, 30));

export interface PlanState {
  path: PathId;
  targets: string[];
  mode: ViewingMode;
  legacy: boolean;
  country: string;
}
export const DEFAULT_PLAN: PlanState = { path: "essential", targets: ["avengers-doomsday"], mode: "release", legacy: false, country: "" };
const PATH_IDS = ["official-doomsday", "essential", "complete", "infinity", "multiverse", "wandavision", "street", "deadpool", "custom"];
const MODES = ["release", "chronological", "story", "custom"];
export const planStore = createStore<PlanState>("mcu-explorer:watch-plan", DEFAULT_PLAN, (v) => {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  return {
    path: PATH_IDS.includes(o.path as string) ? (o.path as PathId) : DEFAULT_PLAN.path,
    targets: strings(o.targets) ?? DEFAULT_PLAN.targets,
    mode: MODES.includes(o.mode as string) ? (o.mode as ViewingMode) : DEFAULT_PLAN.mode,
    legacy: typeof o.legacy === "boolean" ? o.legacy : DEFAULT_PLAN.legacy,
    country: typeof o.country === "string" && /^[A-Z]{2}$/.test(o.country) ? o.country : "",
  };
});

export interface CustomList {
  id: string;
  name: string;
  items: string[];
  created: string;
}
export interface ListsState {
  active: string | null;
  lists: CustomList[];
}
const NO_LISTS: ListsState = { active: null, lists: [] };
export const listsStore = createStore<ListsState>("mcu-explorer:watchlists", NO_LISTS, (v) => {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const lists = Array.isArray(o.lists)
    ? o.lists
        .filter((l): l is CustomList => !!l && typeof l.id === "string" && typeof l.name === "string")
        .map((l) => ({ id: l.id, name: l.name.slice(0, 80), items: strings(l.items) ?? [], created: typeof l.created === "string" ? l.created : "" }))
    : [];
  return { active: typeof o.active === "string" && lists.some((l) => l.id === o.active) ? o.active : (lists[0]?.id ?? null), lists };
});

export const newListId = () => `list-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Shareable form of a list: names and project ids only (no progress). */
export const encodeShare = (l: Pick<CustomList, "name" | "items">) =>
  `name=${encodeURIComponent(l.name)}&list=${encodeURIComponent(l.items.join(","))}`;
