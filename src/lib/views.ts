import type { Dataset } from "./schema";

/**
 * The Universe page's view of the dataset: the same shape, with everything the map and its panels
 * never read left empty, so far less data is serialised into the page and hydrated in the browser.
 *
 * Kept: every project, universe, character, connection, canon classification, storyline and source
 * (the graph, filters, detail panel, search and character highlighting use them), synopses, and
 * episode dates (for series progress in the panel).
 * Left empty: plots, post-credits notes, cast lists, writers, rating snapshots and date histories
 * (shown on project pages, not here), per-episode credits and links, and the change history,
 * review queue and verification log (shown on the Updates and Sources pages).
 * The full record is one click away on each project's own page.
 */
const cache = new WeakMap<Dataset, Dataset>();

export function universeView(data: Dataset): Dataset {
  const hit = cache.get(data);
  if (hit) return hit;
  const view: Dataset = {
    ...data,
    projects: data.projects.map((p) => ({
      ...p,
      plot: [],
      postCredits: [],
      cast: [],
      writers: [],
      introduces: [],
      dateHistory: [],
      imdb: undefined,
      rt: undefined,
      statusNote: undefined,
    })),
    seasons: data.seasons.map((s) => ({
      ...s,
      episodes: s.episodes.map((e) => ({ ...e, directedBy: "", writtenBy: "", characters: [], connections: [] })),
    })),
    characters: data.characters.map((c) => ({ ...c, arcs: [], bio: "" })),
    history: [],
    review: { conflicts: [], candidates: [], unverified: [], dismissed: [] },
    verification: { ...data.verification, projects: {} },
  };
  // The server keeps one dataset in memory, so the trimmed view (and the overview layout computed
  // from it) is built once rather than on every request.
  cache.set(data, view);
  return view;
}
