"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatDate } from "@/lib/derive";
import type { Character, Season } from "@/lib/schema";
import { seasonState } from "@/lib/sync/season";
import { cn } from "@/lib/utils";
import { ReleaseDate } from "./release-time";

const STATE_LABEL = { completed: "Completed", ongoing: "Airing", scheduled: "Scheduled", announced: "Announced" };
const STATE_CLS = {
  completed: "text-emerald-400",
  ongoing: "text-sky-400",
  scheduled: "text-accent-strong",
  announced: "text-violet-300",
};

/** Seasons of a series, each expandable into its episodes. */
export function SeasonList({
  seasons,
  today,
  cast,
  defaultOpen,
}: {
  seasons: Season[];
  today: string;
  /** Characters known to appear in the series (per-episode appearances are rarely catalogued). */
  cast: Pick<Character, "id" | "name">[];
  defaultOpen?: number;
}) {
  const [open, setOpen] = useState<number | null>(defaultOpen ?? null);
  return (
    <ul className="flex flex-col gap-2">
      {seasons.map((s) => {
        const st = seasonState(s, today);
        const isOpen = open === s.season;
        return (
          <li key={s.season} className="border-line overflow-hidden rounded-[10px] border">
            <button
              onClick={() => setOpen(isOpen ? null : s.season)}
              aria-expanded={isOpen}
              className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-white/[0.03]"
            >
              <span className="display text-lg">Season {s.season}</span>
              <span className={cn("text-xs font-semibold", STATE_CLS[st.state])}>{STATE_LABEL[st.state]}</span>
              <span className="text-muted text-xs">
                {st.total ? `${st.released} of ${st.total} episodes released` : "Episode count not announced"}
                {s.announcedEpisodes == null && st.total > 0 && st.state !== "completed" && " (as listed so far)"}
              </span>
              <span className="text-dim text-xs">
                {st.premiere ? formatDate(st.premiere) : "Release date not announced"}
                {st.finale && st.finale !== st.premiere && ` – ${formatDate(st.finale)}`}
              </span>
              <ChevronDown className={cn("ml-auto size-4 transition-transform", isOpen && "rotate-180")} />
              {st.total > 0 && (
                <span className="bg-surface-2 h-1 w-full overflow-hidden rounded-full" aria-hidden>
                  <span
                    className="bg-accent block h-full rounded-full"
                    style={{ width: `${(st.released / st.total) * 100}%` }}
                  />
                </span>
              )}
            </button>
            {isOpen && (
              <div className="border-line border-t px-4 py-3">
                {s.nextSeason && (
                  <p className="text-muted mb-3 text-xs">
                    <strong className="text-fg">
                      {s.nextSeason.status === "cancelled"
                        ? "Next season cancelled."
                        : s.nextSeason.status === "concluded"
                          ? "Final season."
                          : s.nextSeason.status === "not-announced"
                            ? "No further season announced."
                            : "Another season is on the way."}
                    </strong>{" "}
                    {s.nextSeason.note}{" "}
                    {s.nextSeason.project && (
                      <Link className="link" href={`/projects/${s.nextSeason.project}`}>
                        Details
                      </Link>
                    )}
                  </p>
                )}
                {s.episodes.length === 0 ? (
                  <p className="text-muted text-sm">No episodes have been listed yet.</p>
                ) : (
                  <div className="overflow-x-auto" data-lenis-prevent>
                    <table className="w-full min-w-[560px] text-sm">
                      <thead>
                        <tr className="eyebrow text-left">
                          <th className="w-10 py-1.5 font-normal">#</th>
                          <th className="py-1.5 font-normal">Title</th>
                          <th className="py-1.5 font-normal">Released</th>
                          <th className="py-1.5 font-normal">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.episodes.map((e) => {
                          const out = !!e.date && e.date <= today;
                          return (
                            <tr key={e.number} className="border-line border-t align-top">
                              <td className="text-dim py-2 font-mono text-xs">{e.number}</td>
                              <td className="py-2 pr-3">
                                {e.title}
                                {(e.directedBy || e.writtenBy) && (
                                  <span className="text-dim block text-[11px]">
                                    {e.directedBy && `Directed by ${e.directedBy}`}
                                    {e.directedBy && e.writtenBy && " · "}
                                    {e.writtenBy && `Written by ${e.writtenBy}`}
                                  </span>
                                )}
                                {e.connections.length > 0 && (
                                  <span className="text-dim block text-[11px]">
                                    Connects to: {e.connections.join(", ")}
                                  </span>
                                )}
                              </td>
                              <td className="text-muted py-2 pr-3 text-xs whitespace-nowrap">
                                <ReleaseDate date={e.date} time={s.releaseTime} />
                              </td>
                              <td className={cn("py-2 text-xs", out ? "text-emerald-400" : "text-violet-300")}>
                                {out ? "Released" : e.date ? "Scheduled" : "TBA"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="text-dim mt-3 text-[11px]">
                  Characters: {cast.length ? cast.map((c) => c.name).join(", ") : "none catalogued"}. Per-episode
                  appearances are not catalogued yet, so this lists the series&apos; known characters.
                  {s.checked && ` Episode list last refreshed ${formatDate(s.checked)}.`}
                  {s.releaseTime &&
                    ` Episodes release at ${s.releaseTime.time} (${s.releaseTime.zone.replace("_", " ")}).`}
                </p>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
