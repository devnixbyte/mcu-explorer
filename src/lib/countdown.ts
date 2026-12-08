import { zonedToUtc } from "@/components/release-time";

/**
 * The moment a release counts down to, in the reader's own time zone. With an official release time
 * (a Disney+ premiere at 6 p.m. PT) it is that exact instant; otherwise local midnight at the start
 * of the release day, since a film opens on that date wherever the reader is.
 */
export function releaseInstant(date: string, time?: { time: string; zone: string } | null): number {
  if (time) return zonedToUtc(date, time.time, time.zone).getTime();
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** Days, hours, minutes and seconds left; never negative. */
export function remaining(target: number, now: number) {
  const s = Math.max(0, Math.floor((target - now) / 1000));
  return { done: target <= now, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}
