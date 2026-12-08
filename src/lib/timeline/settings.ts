import { DEFAULT_FILTERS, type Order, type TimelineFilters } from "./layout";

/**
 * Everything the viewer can change about the timeline, in one serialisable object. Presentation
 * only: none of these settings alter the underlying records.
 */
export type View = "map" | "list";
export type Connections = "all" | "official" | "none";
export type Labels = "auto" | "always" | "off";

export interface TimelineSettings {
  view: View;
  order: Order;
  /** Universe isolated (or, in universe-specific order, the universe being read). */
  universe: string | null;
  filters: TimelineFilters;
  /** Episode markers around series records (always on in episode-level order). */
  episodes: boolean;
  connections: Connections;
  artwork: boolean;
  labels: Labels;
}

export const DEFAULT_SETTINGS: TimelineSettings = {
  view: "map",
  order: "release",
  universe: null,
  filters: DEFAULT_FILTERS,
  episodes: true,
  connections: "all",
  artwork: true,
  labels: "auto",
};

export const VIEWS: { id: View; label: string; hint: string }[] = [
  { id: "map", label: "Timeline", hint: "Every universe on its own lane, with branch points and crossings." },
  { id: "list", label: "List", hint: "Every record as a readable list: release, story order, episodes, characters and universes." },
];

export const ORDERS: { id: Order; label: string; hint: string }[] = [
  { id: "release", label: "Release", hint: "Records placed by real-world release date." },
  { id: "chronological", label: "In-universe", hint: "Sacred Timeline records by in-universe placement. Records with no established placement are left out, not guessed." },
  { id: "episodes", label: "Episodes", hint: "Every dated episode as its own event." },
  { id: "universe", label: "One universe", hint: "One universe in its own sequence, with the records it crosses over with." },
];

export const FILTERS: { key: keyof TimelineFilters; label: string; group: "format" | "status" | "canon" }[] = [
  { key: "movies", label: "Movies", group: "format" },
  { key: "series", label: "Series", group: "format" },
  { key: "animation", label: "Animation", group: "format" },
  { key: "specials", label: "Specials", group: "format" },
  { key: "completed", label: "Released", group: "status" },
  { key: "upcoming", label: "Upcoming", group: "status" },
  { key: "confirmedOnly", label: "Confirmed canon only", group: "canon" },
  { key: "alternate", label: "Alternate realities", group: "canon" },
];

const ORDER_IDS = new Set<string>(ORDERS.map((o) => o.id));
/** Older links used the previous view names; they still open the matching view. */
const VIEW_ALIASES: Record<string, View> = { map: "map", list: "list", loom: "map", yggdrasil: "map", fracture: "map", archive: "list" };

/** Settings from URL search params (unknown values fall back to defaults). */
export function settingsFromParams(p: { view?: string; order?: string; universe?: string }, universes: string[]): TimelineSettings {
  const view = (p.view && VIEW_ALIASES[p.view]) || DEFAULT_SETTINGS.view;
  const order = p.order && ORDER_IDS.has(p.order) ? (p.order as Order) : DEFAULT_SETTINGS.order;
  const universe = p.universe && universes.includes(p.universe) ? p.universe : order === "universe" ? "earth-616" : null;
  return { ...DEFAULT_SETTINGS, view, order, universe };
}

/** The URL query that reproduces the shareable parts of the settings. */
export function settingsQuery(s: TimelineSettings, focus?: string | null) {
  const q = new URLSearchParams();
  if (s.view !== DEFAULT_SETTINGS.view) q.set("view", s.view);
  if (s.order !== DEFAULT_SETTINGS.order) q.set("order", s.order);
  if (s.universe) q.set("universe", s.universe);
  if (focus) q.set("focus", focus);
  const str = q.toString();
  return str ? `?${str}` : "";
}

/** Settings that differ from the defaults, for the "N changed" count. */
export function changedSettings(s: TimelineSettings) {
  const out: string[] = [];
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof TimelineSettings)[]) {
    if (k === "filters") {
      for (const f of FILTERS) if (s.filters[f.key] !== DEFAULT_SETTINGS.filters[f.key]) out.push(f.label);
    } else if (s[k] !== DEFAULT_SETTINGS[k]) out.push(k);
  }
  return out;
}
