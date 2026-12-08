"use client";

import { useEffect, useState } from "react";
import { releaseInstant, remaining } from "@/lib/countdown";
import { cn } from "@/lib/utils";

/**
 * A live countdown to a release, in the reader's time zone (see releaseInstant). Renders after
 * mount to avoid a hydration mismatch, ticks once a second, and never shows negative values.
 */
export function Countdown({ date, time, size = "lg" }: { date: string; time?: { time: string; zone: string } | null; size?: "lg" | "sm" }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <div className={cn("skeleton", size === "lg" ? "h-14 w-64" : "h-11 w-52")} aria-hidden />;
  const left = remaining(releaseInstant(date, time), now);
  if (left.done) return <p className="text-sm text-emerald-400">Out now.</p>;
  const parts: [number, string][] = [
    [left.days, "days"],
    [left.hours, "hrs"],
    [left.minutes, "min"],
    [left.seconds, "sec"],
  ];
  return (
    <div role="timer" aria-label={`${left.days} days, ${left.hours} hours and ${left.minutes} minutes until release`} className="flex gap-2">
      {parts.map(([v, l]) => (
        <div key={l} className={cn("border-line rounded-[10px] border bg-black/40 text-center", size === "lg" ? "min-w-14 px-2 py-1.5" : "min-w-11 px-1.5 py-1")}>
          <div className={cn("display tabular-nums", size === "lg" ? "text-3xl" : "text-xl")}>{String(v).padStart(2, "0")}</div>
          <div className={cn("eyebrow", size === "sm" && "!text-[9px]")}>{l}</div>
        </div>
      ))}
    </div>
  );
}
