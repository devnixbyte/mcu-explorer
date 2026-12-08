import { posterSrc } from "./artwork";
import { TYPE_LABEL } from "./derive";
import { isOut, type Dataset, type ProjectType } from "./schema";

/**
 * The countdown list: every officially announced, unreleased project, from the same records as the
 * Upcoming page (projects + data/upcoming.json). Nothing here invents a date: only a confirmed
 * release date gets a countdown; a release window is shown as text; anything else is "not announced".
 */

export type ReleaseGroup = "movie" | "series" | "animation" | "special";
export const RELEASE_GROUPS: [ReleaseGroup, string][] = [
  ["movie", "Movies"],
  ["series", "Series"],
  ["animation", "Animation"],
  ["special", "Specials"],
];
const GROUP_OF: Record<ProjectType, ReleaseGroup> = { movie: "movie", series: "series", animated: "animation", special: "special", short: "special" };

export interface UpcomingRelease {
  id: string;
  title: string;
  group: ReleaseGroup;
  typeLabel: string;
  studio: string;
  /** Confirmed release date (YYYY-MM-DD), or null. */
  date: string | null;
  /** Official release time, when one is recorded for a series premiere. */
  time: { time: string; zone: string } | null;
  /** "2027", "March 2027"… when only a window is known. */
  window: string | null;
  delayed: boolean;
  poster: string | null;
  color: string;
}

export function upcomingReleases(data: Dataset): UpcomingRelease[] {
  const universe = new Map(data.universes.map((u) => [u.id, u.color]));
  const seen = new Set<string>();
  const out: UpcomingRelease[] = [];
  for (const u of data.upcoming) {
    const p = data.projects.find((x) => x.id === u.project);
    if (!p || isOut(p) || seen.has(p.id)) continue;
    if (p.status === "cancelled" || p.status === "unconfirmed") continue;
    seen.add(p.id);
    const confirmed = u.dateStatus === "confirmed" && !!p.release && p.status !== "delayed";
    const season = confirmed ? data.seasons.find((s) => s.project === p.id && s.releaseTime) : undefined;
    out.push({
      id: p.id,
      title: p.title,
      group: GROUP_OF[p.type],
      typeLabel: TYPE_LABEL[p.type],
      studio: p.studio,
      date: confirmed ? p.release : null,
      time: season?.releaseTime ? { time: season.releaseTime.time, zone: season.releaseTime.zone } : null,
      window: !confirmed && u.dateStatus === "window" ? (u.window ?? null) : null,
      delayed: p.status === "delayed",
      poster: posterSrc(p.id, "thumb"),
      color: universe.get(p.universe) ?? "#e23636",
    });
  }
  const windowDate = new Map(data.upcoming.map((u) => [u.project, u.windowDate]));
  const rank = (r: UpcomingRelease) => (r.date ? 0 : r.window ? 1 : 2);
  return out.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.date ?? windowDate.get(a.id) ?? "9999").localeCompare(b.date ?? windowDate.get(b.id) ?? "9999") ||
      a.title.localeCompare(b.title),
  );
}
