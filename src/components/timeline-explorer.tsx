"use client";

import { ListVideo } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  byRelease,
  episodeTimeline,
  formatDate,
  indexOf,
  isMcu,
  relations,
  seasonsOf,
  TIER_LABEL,
  TYPE_LABEL,
  watchOrder,
} from "@/lib/derive";
import { selectableUniverses, universeLabel } from "@/lib/designations";
import { MODES, type TimelineMode } from "@/lib/timeline-modes";
import { isOut, type Dataset, type Project } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { CanonBadge, StatusBadge } from "./bits";
import { Poster } from "./poster";
import { ReleaseDate } from "./release-time";
import { SeasonList } from "./season-list";

const TIER_CLS = {
  essential: "border-accent/60 bg-accent-soft text-fg",
  recommended: "border-gold/50 text-gold",
  optional: "border-line text-dim",
};

export function TimelineExplorer({
  data,
  today,
  initialMode,
  initialCharacter,
  initialUniverse,
  modes = MODES.map((m) => m.id),
}: {
  data: Dataset;
  today: string;
  initialMode: TimelineMode;
  initialCharacter: string;
  initialUniverse: string;
  modes?: TimelineMode[];
}) {
  const [mode, setMode] = useState<TimelineMode>(modes.includes(initialMode) ? initialMode : modes[0]);
  const [character, setCharacter] = useState(initialCharacter);
  const [universe, setUniverse] = useState(initialUniverse);
  const [withUpcoming, setWithUpcoming] = useState(true);
  const uni = useMemo(() => new Map(data.universes.map((u) => [u.id, u])), [data]);
  const story = useMemo(() => new Map(data.storylines.map((s) => [s.id, s.name])), [data]);
  const windows = useMemo(() => new Map(data.upcoming.map((u) => [u.project, u])), [data]);

  const list = useMemo(() => {
    if (mode === "episodes") return [];
    const base = watchOrder(data, mode, { character, universe });
    if (mode !== "release" || !withUpcoming) return base;
    // Upcoming entries in the same scope, dated ones first, then by window.
    const future = data.projects
      .filter(
        (p) =>
          !isOut(p) &&
          p.status !== "cancelled" &&
          (isMcu(data, p) || data.canon[p.id].confidence === "officially-connected"),
      )
      .sort(
        (a, b) =>
          (a.release ?? windows.get(a.id)?.windowDate ?? "9999").localeCompare(
            b.release ?? windows.get(b.id)?.windowDate ?? "9999",
          ) || byRelease(a, b),
      );
    return [...base, ...future];
  }, [data, mode, character, universe, withUpcoming, windows]);

  const heading = (p: Project) =>
    mode === "chronological"
      ? p.setting
      : p.release
        ? p.release.slice(0, 4)
        : (windows.get(p.id)?.window ?? "Release date not announced");
  const blurb = MODES.find((m) => m.id === mode)!.blurb;

  return (
    <div>
      <div role="tablist" aria-label="Viewing mode" className="flex flex-wrap gap-1.5">
        {MODES.filter((m) => modes.includes(m.id)).map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={mode === m.id}
            data-active={mode === m.id}
            className="chip px-3.5 py-1.5 text-sm"
            onClick={() => setMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="text-muted mt-3 max-w-2xl text-sm">{blurb}</p>

      {mode === "release" && (
        <label className="text-muted mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-[var(--accent)]"
            checked={withUpcoming}
            onChange={(e) => setWithUpcoming(e.target.checked)}
          />
          Include upcoming projects
        </label>
      )}
      {mode === "character" && (
        <label className="mt-4 block max-w-sm">
          <span className="eyebrow mb-2 block">Character</span>
          <select className="field" value={character} onChange={(e) => setCharacter(e.target.value)}>
            {[...data.characters]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.alias ? ` — ${c.alias}` : ""}
                </option>
              ))}
          </select>
        </label>
      )}
      {mode === "universe" && (
        <label className="mt-4 block max-w-sm">
          <span className="eyebrow mb-2 block">Universe</span>
          <select className="field" value={universe} onChange={(e) => setUniverse(e.target.value)}>
            {selectableUniverses(data).map((u) => (
              <option key={u.id} value={u.id}>
                {universeLabel(u)}
              </option>
            ))}
          </select>
        </label>
      )}

      {mode === "episodes" ? (
        <EpisodeTimeline data={data} today={today} />
      ) : (
        <>
          <p className="eyebrow mt-6 mb-4" role="status">
            {list.length} titles
          </p>
          <ol className="relative">
            <span
              aria-hidden
              className="from-accent via-line absolute top-2 bottom-2 left-[7px] w-px bg-gradient-to-b to-transparent"
            />
            {list.map((p, i) => {
              const prev = list[i - 1];
              const showHeading = !prev || heading(prev) !== heading(p);
              return (
                <li key={p.id} className="relative pb-5 pl-8">
                  <span
                    aria-hidden
                    className={cn(
                      "bg-bg absolute top-2 left-0 size-[15px] rounded-full border-[3px]",
                      !isOut(p) && "border-dashed",
                    )}
                    style={{ borderColor: uni.get(p.universe)!.color }}
                  />
                  {showHeading && <p className="display text-muted mb-2 text-2xl">{heading(p)}</p>}
                  <TimelineItem
                    data={data}
                    project={p}
                    index={i}
                    color={uni.get(p.universe)!.color}
                    storyName={(s) => story.get(s)}
                    today={today}
                  />
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}

function TimelineItem({
  data,
  project: p,
  index,
  color,
  storyName,
  today,
}: {
  data: Dataset;
  project: Project;
  index: number;
  color: string;
  storyName: (id: string) => string | undefined;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const r = relations(data, p.id);
  const before = r.before.slice(-3);
  const after = r.after.slice(0, 3);
  const seasons = seasonsOf(data, p.id);
  const cast = (indexOf(data).charactersIn.get(p.id) ?? []).map((c) => ({ id: c.id, name: c.name }));
  const linkList = (items: typeof before) =>
    items.map((l, j) => (
      <span key={l.project.id}>
        {j > 0 && ", "}
        <Link className="link" href={`/projects/${l.project.id}`}>
          {l.project.title}
        </Link>
      </span>
    ));
  return (
    <article className="card p-3 sm:p-4">
      <div className="flex gap-4">
        <Link href={`/projects/${p.id}`} className="w-16 shrink-0 sm:w-20" tabIndex={-1} aria-hidden>
          <Poster project={p} color={color} className="text-[6px] sm:text-[7px]" sizes="80px" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-dim font-mono text-xs">{String(index + 1).padStart(2, "0")}</span>
            <Link href={`/projects/${p.id}`} className="link text-base font-semibold">
              {p.title}
            </Link>
            <StatusBadge status={p.status} />
            <span className={cn("rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase", TIER_CLS[p.tier])}>
              {TIER_LABEL[p.tier]}
            </span>
            <CanonBadge canon={data.canon[p.id]} short />
          </div>
          <p className="text-dim mt-1 text-xs">
            {TYPE_LABEL[p.type]} ·{" "}
            {isOut(p)
              ? `Released ${formatDate(p.release)}`
              : p.release
                ? `Due ${formatDate(p.release)}`
                : "Release date not announced"}{" "}
            · Set: {p.setting}
          </p>
          {p.storylines.length > 0 && (
            <p className="text-muted mt-1 text-xs">
              Storyline: {p.storylines.slice(0, 3).map(storyName).filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
            <p>
              <span className="text-dim">Watch before: </span>
              {before.length ? linkList(before) : "Nothing — a fine place to start"}
            </p>
            <p>
              <span className="text-dim">Watch after: </span>
              {after.length ? linkList(after) : "No direct follow-up yet"}
            </p>
          </div>
          {seasons.length > 0 && (
            <button className="chip mt-2 max-w-full !whitespace-normal" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              <ListVideo className="size-3" />{" "}
              {open ? "Hide episodes" : `Show episodes (${seasons.length} season${seasons.length > 1 ? "s" : ""})`}
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="mt-3">
          <SeasonList seasons={seasons} today={today} cast={cast} defaultOpen={seasons.at(-1)!.season} />
        </div>
      )}
    </article>
  );
}

const PAGE = 120;

function EpisodeTimeline({ data, today }: { data: Dataset; today: string }) {
  const [scope, setScope] = useState<"mcu" | "all">("mcu");
  const [series, setSeries] = useState("");
  const [shown, setShown] = useState(PAGE);
  const all = useMemo(() => episodeTimeline(data, today), [data, today]);
  const seriesList = useMemo(
    () =>
      [...new Map(all.map((r) => [r.project.id, r.project])).values()].sort((a, b) => a.title.localeCompare(b.title)),
    [all],
  );
  const rows = useMemo(
    () =>
      all.filter((r) =>
        series
          ? r.project.id === series
          : scope === "all" || isMcu(data, r.project) || data.canon[r.project.id].continuity === "mcu-sacred-timeline",
      ),
    [all, scope, series, data],
  );
  const released = rows.filter((r) => r.released).length;
  const month = (d: string | null) =>
    d
      ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
      : "Not yet dated";

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-end gap-3">
        <label>
          <span className="eyebrow mb-2 block">Scope</span>
          <select
            aria-label="Scope"
            className="field w-auto"
            value={scope}
            onChange={(e) => setScope(e.target.value as "mcu" | "all")}
            disabled={!!series}
          >
            <option value="mcu">MCU series (Sacred Timeline and branches)</option>
            <option value="all">Every catalogued series</option>
          </select>
        </label>
        <label>
          <span className="eyebrow mb-2 block">Series</span>
          <select
            aria-label="Series"
            className="field w-auto"
            value={series}
            onChange={(e) => {
              setSeries(e.target.value);
              setShown(PAGE);
            }}
          >
            <option value="">All series</option>
            {seriesList.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="eyebrow mt-5 mb-3" role="status">
        {rows.length} episodes · {released} released · {rows.length - released} still to come
      </p>
      <ol className="flex flex-col">
        {rows.slice(0, shown).map((r, i) => {
          const prev = rows[i - 1];
          const head = !prev || month(prev.episode.date) !== month(r.episode.date);
          return (
            <li key={`${r.project.id}-${r.season.season}-${r.episode.number}`}>
              {head && <p className="display text-muted mt-4 mb-1 text-xl">{month(r.episode.date)}</p>}
              <div className="border-line flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-t py-2 text-sm">
                <span className="text-dim w-36 shrink-0 text-xs">
                  <ReleaseDate date={r.episode.date} time={r.season.releaseTime} />
                </span>
                <Link href={`/projects/${r.project.id}`} className="link shrink-0 font-medium">
                  {r.project.title}
                </Link>
                <span className="text-dim font-mono text-xs">
                  S{r.season.season}·E{r.episode.number}
                </span>
                <span className="min-w-0 flex-1">{r.episode.title}</span>
                <span className={cn("text-xs", r.released ? "text-emerald-400" : "text-violet-300")}>
                  {r.released ? "Released" : r.episode.date ? "Scheduled" : "TBA"}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {shown < rows.length && (
        <button className="chip mt-4" onClick={() => setShown((n) => n + PAGE)}>
          Show {Math.min(PAGE, rows.length - shown)} more
        </button>
      )}
    </div>
  );
}
