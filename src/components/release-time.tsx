"use client";

import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/derive";

/** Converts a wall-clock time in an IANA zone to a UTC instant (DST-aware). */
export function zonedToUtc(date: string, time: string, zone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  let guess = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes settle the zone offset, including across DST changes.
  for (let i = 0; i < 2; i++) {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
        .formatToParts(new Date(guess))
        .map((p) => [p.type, p.value]),
    );
    const asIfUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
    guess += Date.UTC(y, m - 1, d, hh, mm) - asIfUtc;
  }
  return new Date(guess);
}

const subscribe = () => () => {};

/**
 * A release date. With a known release time it shows the moment in the reader's own time zone
 * (after hydration), e.g. a 6 p.m. PT Disney+ drop appears as the next morning in India.
 */
export function ReleaseDate({
  date,
  time,
  className,
}: {
  date: string | null;
  time?: { time: string; zone: string };
  className?: string;
}) {
  const local = useSyncExternalStore(
    subscribe,
    () => {
      if (!date || !time) return null;
      const at = zonedToUtc(date, time.time, time.zone);
      return at.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
    },
    () => null,
  );
  if (!date) return <span className={className}>Date not announced</span>;
  return (
    <span className={className} title={time ? `${formatDate(date)}, ${time.time} ${time.zone}` : undefined}>
      {local ?? formatDate(date)}
      {local && <span className="text-dim"> (your time)</span>}
    </span>
  );
}
