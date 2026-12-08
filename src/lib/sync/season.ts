import type { Season } from "../schema";

export interface SeasonState {
  total: number;
  released: number;
  remaining: number;
  state: "completed" | "ongoing" | "scheduled" | "announced";
  premiere: string | null;
  finale: string | null;
}

/** Release progress of a season on a given day. */
export function seasonState(s: Pick<Season, "episodes" | "announcedEpisodes">, today: string): SeasonState {
  // Placeholder rows ("TBA", no date) don't tell us how many episodes a season will have.
  const listed = s.episodes.filter((e) => e.title !== "TBA" || e.date).length;
  const total = Math.max(s.announcedEpisodes ?? 0, listed);
  const released = s.episodes.filter((e) => e.date && e.date <= today).length;
  const dates = s.episodes
    .map((e) => e.date)
    .filter((d): d is string => !!d)
    .sort();
  const state =
    total > 0 && released >= total ? "completed" : released > 0 ? "ongoing" : dates.length ? "scheduled" : "announced";
  return {
    total,
    released,
    remaining: Math.max(total - released, 0),
    state,
    premiere: dates[0] ?? null,
    finale: total > 0 && dates.length === total ? dates[dates.length - 1] : null,
  };
}
