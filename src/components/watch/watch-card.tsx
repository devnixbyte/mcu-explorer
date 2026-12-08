"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, ListVideo, MonitorPlay, Trash2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { memo, useState } from "react";
import { formatDate, TYPE_LABEL } from "@/lib/derive";
import { isOut, type Canon, type Project } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { formatMinutes, type Completion, type EpisodeEntry, type PlanItem, type WatchTime } from "@/lib/watch/plan";
import { CanonBadge } from "../bits";
import { Poster } from "../poster";
import { WhereToWatch, type StreamingMetaProps } from "../where-to-watch";
import type { ProjectStreaming } from "@/lib/streaming/schema";
import { RelevanceBadge, WatchCheck } from "./parts";

export interface CardProps {
  item: PlanItem;
  number: number;
  color: string;
  universe: string;
  canon: Canon;
  time: WatchTime;
  episodes: EpisodeEntry[];
  completion: Completion;
  watchedEpisodes: ReadonlySet<string>;
  prev: Project | null;
  next: Project | null;
  country: string;
  highlight: boolean;
  open: boolean;
  onOpen: (id: string, open: boolean) => void;
  onToggle: (id: string) => void;
  onToggleEpisode: (id: string, key: string) => void;
  onToggleSeason: (id: string, season: number) => void;
  /** Custom lists only. */
  edit?: { onMove: (id: string, by: -1 | 1) => void; onRemove: (id: string) => void; first: boolean; last: boolean; canMove: boolean };
}

export const WatchCard = memo(function WatchCard(props: CardProps) {
  const { item, number, completion, time, episodes, open } = props;
  const p = item.project;
  const [providers, setProviders] = useState(false);
  const released = isOut(p);
  const series = episodes.length > 0;
  const length = series
    ? `${time.episodes ?? 0} episode${time.episodes === 1 ? "" : "s"}${time.minutes ? ` · ${formatMinutes(time.minutes, true)}` : ""}`
    : formatMinutes(time.minutes, time.estimated);

  return (
    <li
      id={`watch-${p.id}`}
      data-testid="watch-card"
      className={cn(
        "wg-card card group relative overflow-hidden transition-[border-color,opacity,box-shadow] duration-300",
        completion.complete && "opacity-60 hover:opacity-100",
        item.target && "border-accent/50",
        props.highlight && "ring-accent ring-2",
      )}
    >
      <div className="flex gap-3 p-3 sm:gap-4">
        <Link href={`/projects/${p.id}`} className="relative w-[64px] shrink-0 sm:w-[76px]" tabIndex={-1} aria-hidden>
          <Poster project={p} color={props.color} sizes="80px" className="text-[9px] shadow-[0_8px_24px_rgb(0_0_0/0.45)] transition-transform duration-300 group-hover:-translate-y-0.5" />
          <span className="absolute -top-1.5 -left-1.5 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-white ring-1 ring-white/15">
            {String(number).padStart(2, "0")}
          </span>
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <Link href={`/projects/${p.id}`} className={cn("text-[15px] leading-snug font-semibold hover:underline", completion.complete && "line-through decoration-white/30")}>
                {p.title}
              </Link>
              <p className="text-dim mt-0.5 text-xs">
                {p.release?.slice(0, 4) ?? "TBA"} · {length} · {TYPE_LABEL[p.type]} ·{" "}
                <span style={{ color: props.color }}>{props.universe}</span>
              </p>
            </div>
            <WatchCheck
              fraction={completion.fraction}
              disabled={!released}
              onClick={() => props.onToggle(p.id)}
              label={`Mark ${p.title} as watched`}
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <RelevanceBadge relevance={item.relevance} />
            <CanonBadge canon={props.canon} short />
            {item.uncertain && (
              <span className="text-gold inline-flex items-center gap-1 text-[11px]" title="Strongly supported, but not officially confirmed">
                <TriangleAlert className="size-3" /> Unconfirmed link
              </span>
            )}
            {item.target && <span className="text-accent font-mono text-[10px] tracking-[0.14em] uppercase">Your goal</span>}
          </div>

          <p className="text-muted mt-1.5 line-clamp-2 text-xs leading-relaxed">
            {item.target && !released ? "Your goal. Not released yet." : item.reason}
          </p>

          {(props.prev || props.next) && (
            <p className="text-dim mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px]">
              {props.prev && (
                <span>
                  After{" "}
                  <Link href={`/projects/${props.prev.id}`} className="text-muted hover:text-fg">
                    {props.prev.title}
                  </Link>
                </span>
              )}
              {props.next && (
                <span>
                  Leads to{" "}
                  <Link href={`/projects/${props.next.id}`} className="text-muted hover:text-fg">
                    {props.next.title}
                  </Link>
                </span>
              )}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {series && (
              <button type="button" className="chip" aria-expanded={open} onClick={() => props.onOpen(p.id, !open)}>
                <ListVideo className="size-3" />
                Episodes {completion.done}/{completion.total}
                <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
              </button>
            )}
            {released && (
              <button type="button" className="chip" aria-expanded={providers} onClick={() => setProviders(!providers)}>
                <MonitorPlay className="size-3" /> Where to watch
                <ChevronDown className={cn("size-3 transition-transform", providers && "rotate-180")} />
              </button>
            )}
            {completion.fraction > 0 && !completion.complete && (
              <span className="text-accent ml-1 font-mono text-[11px]">{Math.round(completion.fraction * 100)}% watched</span>
            )}
            {props.edit && (
              <span className="ml-auto flex gap-1">
                <IconButton label={`Move ${p.title} up`} disabled={!props.edit.canMove || props.edit.first} onClick={() => props.edit!.onMove(p.id, -1)}>
                  <ArrowUp className="size-3.5" />
                </IconButton>
                <IconButton label={`Move ${p.title} down`} disabled={!props.edit.canMove || props.edit.last} onClick={() => props.edit!.onMove(p.id, 1)}>
                  <ArrowDown className="size-3.5" />
                </IconButton>
                <IconButton label={`Remove ${p.title} from this list`} onClick={() => props.edit!.onRemove(p.id)}>
                  <Trash2 className="size-3.5" />
                </IconButton>
              </span>
            )}
          </div>
        </div>
      </div>

      {series && open && (
        <EpisodeList
          project={p}
          episodes={episodes}
          watched={props.watchedEpisodes}
          whole={completion.complete}
          onToggle={(key) => props.onToggleEpisode(p.id, key)}
          onSeason={(s) => props.onToggleSeason(p.id, s)}
        />
      )}
      {providers && <WhereToWatchPanel project={p} />}
    </li>
  );
});

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="border-line text-muted hover:border-line-strong hover:text-fg grid size-7 place-items-center rounded-lg border disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function EpisodeList({
  project,
  episodes,
  watched,
  whole,
  onToggle,
  onSeason,
}: {
  project: Project;
  episodes: EpisodeEntry[];
  watched: ReadonlySet<string>;
  whole: boolean;
  onToggle: (key: string) => void;
  onSeason: (season: number) => void;
}) {
  const seasons = [...new Set(episodes.map((e) => e.season))];
  return (
    <div className="border-line border-t bg-black/20 px-3 py-3 sm:px-4" data-testid="episode-list">
      {seasons.map((s) => {
        const eps = episodes.filter((e) => e.season === s);
        const out = eps.filter((e) => e.released);
        const seen = out.filter((e) => whole || watched.has(e.key)).length;
        return (
          <div key={s} className="mb-3 last:mb-0">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="eyebrow">
                {eps[0].seasonLabel} · {seen}/{out.length} watched
              </p>
              {out.length > 0 && (
                <button type="button" className="text-dim hover:text-fg text-[11px] underline-offset-2 hover:underline" onClick={() => onSeason(s)}>
                  {seen === out.length ? "Unmark season" : "Mark season watched"}
                </button>
              )}
            </div>
            <ol className="grid gap-0.5">
              {eps.map((e) => {
                const on = whole || watched.has(e.key);
                return (
                  <li key={e.key}>
                    <label className={cn("flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-xs", e.released ? "cursor-pointer hover:bg-white/[0.03]" : "opacity-50")}>
                      <input
                        type="checkbox"
                        className="accent-[var(--accent)]"
                        checked={on}
                        disabled={!e.released}
                        onChange={() => onToggle(e.key)}
                        aria-label={`${project.title} season ${e.season} episode ${e.number}: ${e.title}`}
                      />
                      <span className="text-dim w-14 shrink-0 font-mono text-[11px]">
                        S{e.season}·E{e.number}
                      </span>
                      <span className={cn("min-w-0 flex-1 truncate", on && "text-muted line-through decoration-white/20")}>{e.title}</span>
                      <span className="text-dim shrink-0 font-mono text-[11px]">{e.date ? formatDate(e.date) : "Date TBA"}</span>
                    </label>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
      <p className="text-dim mt-2 text-[11px]">
        Episode runtimes are not in the database; series time is an estimate. Episodes stay in their own order: no
        verified episode-level chronology is used.
      </p>
    </div>
  );
}

interface ProvidersResponse {
  data: ProjectStreaming;
  meta: StreamingMetaProps;
}

function WhereToWatchPanel({ project }: { project: Project }) {
  const { data, isLoading, isError } = useQuery<ProvidersResponse>({
    queryKey: ["providers", project.id],
    queryFn: async () => {
      const res = await fetch(`/api/providers?project=${encodeURIComponent(project.id)}`);
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    },
    staleTime: 60 * 60_000,
  });
  return (
    <div className="border-line border-t bg-black/20 px-3 py-3 text-xs sm:px-4">
      <p className="eyebrow mb-2">Where to watch</p>
      {isLoading ? (
        <div className="skeleton h-10" />
      ) : isError || !data ? (
        <p className="text-muted">Where-to-watch information could not be loaded just now.</p>
      ) : (
        <WhereToWatch data={data.data} meta={data.meta} released={isOut(project)} compact />
      )}
    </div>
  );
}
