"use client";

import {
  Check,
  ClipboardCopy,
  Copy,
  Download,
  Link2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { formatDate, indexOf } from "@/lib/derive";
import { earthNumber, selectableUniverses } from "@/lib/designations";
import { isOut, type Dataset, type Project } from "@/lib/schema";
import { heroSrc, posterSrc } from "@/lib/artwork";
import { cn } from "@/lib/utils";
import {
  applyFilters,
  buildPlan,
  completionOf,
  episodesOf,
  filtersActive,
  formatMinutes,
  KIND_LABEL,
  MODE_HINT,
  MODE_LABEL,
  NO_FILTERS,
  orderPlan,
  pathById,
  PATHS,
  RELEVANCE_DEFINITION,
  RELEVANCE_LABEL,
  sortItems,
  SORT_LABEL,
  storyNeighbours,
  watchTime,
  type Completion,
  type EpisodeEntry,
  type Filters,
  type Kind,
  type PathId,
  type Relevance,
  type SortKey,
  type ViewingMode,
  type WatchTime,
} from "@/lib/watch/plan";
import {
  encodeShare,
  episodeStore,
  listsStore,
  logStore,
  logWatch,
  newListId,
  planStore,
  watchedStore,
  type CustomList,
} from "@/lib/watch/store";
import { ConfirmButton, ProjectPicker, RELEVANCE_COLOR, useDebounced } from "./parts";
import { WatchCard } from "./watch-card";
import { useRegion } from "@/lib/region";

/** Goals offered as one-tap shortcuts; any other title can be searched. */
const GOALS = [
  "avengers-doomsday",
  "avengers-secret-wars",
  "brand-new-day",
  "fantastic-four-first-steps",
  "thunderbolts",
  "daredevil-born-again",
  "deadpool-and-wolverine",
];

/** Streaming regions; India is the initial setting, and the reader can pick another. */
const DEFAULT_COUNTRY = "IN";
const COUNTRIES: [string, string][] = [
  ["IN", "India"],
  ["US", "United States"],
  ["GB", "United Kingdom"],
  ["CA", "Canada"],
  ["AU", "Australia"],
  ["NZ", "New Zealand"],
  ["IE", "Ireland"],
  ["SG", "Singapore"],
  ["ZA", "South Africa"],
  ["DE", "Germany"],
  ["FR", "France"],
  ["ES", "Spain"],
  ["IT", "Italy"],
  ["NL", "Netherlands"],
  ["SE", "Sweden"],
  ["BR", "Brazil"],
  ["MX", "Mexico"],
  ["JP", "Japan"],
  ["KR", "South Korea"],
];
export interface SharedList {
  name: string;
  items: string[];
}

export function WatchGuide({ data, today, shared }: { data: Dataset; today: string; shared?: SharedList | null }) {
  const ix = useMemo(() => indexOf(data), [data]);
  const plan = planStore.use();
  const { targets: planTargets, legacy } = plan;
  const listsState = listsStore.use();
  const watchedIds = watchedStore.use();
  const episodeIds = episodeStore.use();
  const log = logStore.use();
  const watched = useMemo(() => new Set(watchedIds), [watchedIds]);
  const eps = useMemo(() => new Set(episodeIds), [episodeIds]);
  const [country, setCountry] = useRegion(plan.country || DEFAULT_COUNTRY);

  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query, 150);
  const [sort, setSort] = useState<SortKey>("order");
  const [openCards, setOpenCards] = useState<ReadonlySet<string>>(new Set());
  const [highlight, setHighlight] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [listsOpen, setListsOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [dismissedShare, setDismissedShare] = useState(false);

  const path = pathById(plan.path);
  const pathId = path.id;
  const activeItems = listsState.lists.find((l) => l.id === listsState.active)?.items;
  const activeList = listsState.lists.find((l) => l.id === listsState.active) ?? null;
  const mode: ViewingMode = path.id === "custom" ? plan.mode : plan.mode === "custom" ? "release" : plan.mode;
  const targets = useMemo(
    () => (pathId === "custom" ? [] : planTargets.filter((t) => indexOf(data).project.has(t))),
    [data, pathId, planTargets],
  );

  // ---- The plan: built from the shared database, ordered by the viewing mode.
  const ordered = useMemo(
    () => orderPlan(data, buildPlan(data, { path: pathId, targets, legacy, custom: activeItems }), mode),
    [data, pathId, targets, legacy, activeItems, mode],
  );
  const episodesById = useMemo(() => {
    const m = new Map<string, EpisodeEntry[]>();
    for (const w of ordered) m.set(w.project.id, episodesOf(data, w.project.id, today));
    return m;
  }, [data, ordered, today]);
  const timeById = useMemo(() => {
    const m = new Map<string, WatchTime>();
    for (const w of ordered) m.set(w.project.id, watchTime(data, w.project, today));
    return m;
  }, [data, ordered, today]);
  const completionById = useMemo(() => {
    const m = new Map<string, Completion>();
    for (const w of ordered) m.set(w.project.id, completionOf(w.project, episodesById.get(w.project.id)!, watched, eps));
    return m;
  }, [ordered, episodesById, watched, eps]);
  const inPlan = useMemo(() => new Set(ordered.map((w) => w.project.id)), [ordered]);
  const neighbours = useMemo(() => {
    const m = new Map<string, ReturnType<typeof storyNeighbours>>();
    for (const w of ordered) m.set(w.project.id, storyNeighbours(data, w.project.id, inPlan));
    return m;
  }, [data, ordered, inPlan]);

  // ---- Progress
  const stats = useMemo(() => {
    let total = 0;
    let remaining = 0;
    let estimated = false;
    let done = 0;
    let films = 0;
    let series = 0;
    for (const w of ordered) {
      const t = timeById.get(w.project.id)!;
      const c = completionById.get(w.project.id)!;
      if (episodesById.get(w.project.id)!.length || /episode|season/.test(w.project.runtime)) series++;
      else films++;
      if (c.complete) done++;
      if (t.minutes !== null) {
        total += t.minutes;
        remaining += t.minutes * (1 - c.fraction);
        estimated ||= t.estimated;
      }
    }
    const nextIndex = ordered.findIndex((w) => isOut(w.project) && !completionById.get(w.project.id)!.complete);
    return { total, remaining, estimated, done, films, series, count: ordered.length, nextIndex };
  }, [ordered, timeById, completionById, episodesById]);
  const pct = stats.count ? Math.round((stats.done / stats.count) * 100) : 0;
  const next = stats.nextIndex >= 0 ? ordered[stats.nextIndex] : null;
  const nextEpisode = next ? episodesById.get(next.project.id)!.find((e) => e.released && !eps.has(e.key)) : undefined;
  const last = log.find((e) => ix.project.has(e.project)) ?? null;

  // ---- Display list: filters and sort never change the watch-order numbers.
  const shown = useMemo(() => {
    const f = { ...filters, query: debouncedQuery };
    const filtered = applyFilters(ordered, f, (id) => completionById.get(id)!.complete);
    return sortItems(
      filtered,
      sort,
      (id) => timeById.get(id)!.minutes,
      (id) => completionById.get(id)!.fraction,
    );
  }, [ordered, filters, debouncedQuery, sort, completionById, timeById]);
  const numberOf = useMemo(() => new Map(ordered.map((w, i) => [w.project.id, i + 1])), [ordered]);

  // ---- Actions
  const setPlan = planStore.set;
  const choosePath = (id: PathId) => {
    const def = pathById(id);
    if (id === "custom" && !listsState.lists.length) createList("My watchlist", []);
    setPlan((p) => ({
      ...p,
      path: id,
      targets: def.targets ?? p.targets,
      legacy: def.legacy,
      mode: id === "custom" ? "custom" : p.mode === "custom" ? "release" : p.mode,
    }));
    setFilters(NO_FILTERS);
  };
  const setTargets = (t: string[]) => setPlan((p) => ({ ...p, targets: t, path: p.path === "custom" ? "essential" : p.path }));

  const toggleProject = useCallback(
    (id: string) => {
      const p = indexOf(data).project.get(id)!;
      const list = episodesOf(data, id, today);
      const c = completionOf(p, list, new Set(watchedStore.get()), new Set(episodeStore.get()));
      const keys = new Set(list.map((e) => e.key));
      if (c.complete) {
        watchedStore.set((w) => w.filter((x) => x !== id));
        episodeStore.set((e) => e.filter((k) => !keys.has(k)));
      } else {
        watchedStore.set((w) => [...new Set([...w, id])]);
        episodeStore.set((e) => [...new Set([...e, ...list.filter((x) => x.released).map((x) => x.key)])]);
        logWatch(id);
      }
    },
    [data, today],
  );
  const toggleEpisode = useCallback(
    (id: string, key: string) => {
      const list = episodesOf(data, id, today).filter((e) => e.released);
      const wholeBefore = watchedStore.get().includes(id);
      let current = new Set(episodeStore.get());
      // A series ticked as a whole (before episode tracking) counts as every released episode watched.
      if (wholeBefore) current = new Set([...current, ...list.map((e) => e.key)]);
      const on = current.has(key);
      if (on) current.delete(key);
      else current.add(key);
      episodeStore.set([...current]);
      const all = list.every((e) => current.has(e.key));
      watchedStore.set((w) => (all ? [...new Set([...w, id])] : w.filter((x) => x !== id)));
      if (!on) logWatch(id, key);
    },
    [data, today],
  );
  const toggleSeason = useCallback(
    (id: string, season: number) => {
      const list = episodesOf(data, id, today).filter((e) => e.released);
      let current = new Set(episodeStore.get());
      if (watchedStore.get().includes(id)) current = new Set([...current, ...list.map((e) => e.key)]);
      const keys = list.filter((e) => e.season === season).map((e) => e.key);
      const allOn = keys.every((k) => current.has(k));
      keys.forEach((k) => (allOn ? current.delete(k) : current.add(k)));
      episodeStore.set([...current]);
      const all = list.every((e) => current.has(e.key));
      watchedStore.set((w) => (all ? [...new Set([...w, id])] : w.filter((x) => x !== id)));
      if (!allOn && keys.length) logWatch(id, keys.at(-1));
    },
    [data, today],
  );
  const openCard = useCallback(
    (id: string, open: boolean) =>
      setOpenCards((s) => {
        const n = new Set(s);
        if (open) n.add(id);
        else n.delete(id);
        return n;
      }),
    [],
  );
  const resetPlanProgress = () => {
    const ids = new Set(ordered.map((w) => w.project.id));
    watchedStore.set((w) => w.filter((x) => !ids.has(x)));
    episodeStore.set((e) => e.filter((k) => !ids.has(k.split(":")[0])));
  };
  const goTo = (id: string) => {
    setFilters(NO_FILTERS);
    setQuery("");
    setSort("order");
    if (episodesById.get(id)?.length) openCard(id, true);
    setHighlight(id);
    setDrawer(false);
    setListsOpen(false);
    requestAnimationFrame(() =>
      document.getElementById(`watch-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
    setTimeout(() => setHighlight((h) => (h === id ? null : h)), 2400);
  };

  // ---- Custom lists
  function createList(name: string, items: string[]) {
    const list: CustomList = { id: newListId(), name, items, created: new Date().toISOString() };
    listsStore.set((s) => ({ active: list.id, lists: [...s.lists, list] }));
    return list;
  }
  const updateList = (id: string, fn: (l: CustomList) => CustomList) =>
    listsStore.set((s) => ({ ...s, lists: s.lists.map((l) => (l.id === id ? fn(l) : l)) }));
  const saveAsList = () => {
    createList(targets.length ? `Ready for ${ix.project.get(targets[0])!.title}` : path.name, ordered.map((w) => w.project.id));
    setPlan((p) => ({ ...p, path: "custom", mode: "custom" }));
  };
  const moveItem = useCallback(
    (id: string, by: -1 | 1) => {
      if (!activeList) return;
      updateList(activeList.id, (l) => {
        const items = [...l.items];
        const i = items.indexOf(id);
        const j = i + by;
        if (i < 0 || j < 0 || j >= items.length) return l;
        [items[i], items[j]] = [items[j], items[i]];
        return { ...l, items };
      });
    },
    [activeList],
  );
  const removeItem = useCallback(
    (id: string) => activeList && updateList(activeList.id, (l) => ({ ...l, items: l.items.filter((x) => x !== id) })),
    [activeList],
  );

  const flash = (what: string) => {
    setCopied(what);
    setTimeout(() => setCopied(null), 1800);
  };
  const copyText = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(what);
    } catch {
      window.prompt("Copy:", text);
    }
  };
  const listText = () =>
    ordered.map((w, i) => `${i + 1}. ${w.project.title} (${w.project.release?.slice(0, 4) ?? "TBA"})`).join("\n");

  const sharedValid = shared ? shared.items.filter((id) => ix.project.has(id)) : [];
  const goalTitle = targets.map((t) => ix.project.get(t)!.title).join(" & ");
  const cover = targets[0] ?? (path.id === "custom" ? ordered[0]?.project.id : path.cover);
  const coverSrc = cover ? (heroSrc(cover)?.src ?? null) : null;
  const universes = useMemo(() => new Map(data.universes.map((u) => [u.id, u])), [data]);
  const universeLabel = (id: string) => {
    const u = universes.get(id);
    return u ? (earthNumber(u) ?? u.name) : id;
  };
  const years = useMemo(() => {
    const ys = data.projects.filter(isOut).map((p) => Number(p.release!.slice(0, 4)));
    const out: number[] = [];
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) out.push(y);
    return out;
  }, [data]);
  const releasedProjects = useMemo(() => data.projects.filter((p) => p.status !== "cancelled"), [data]);
  const listProps = {
    projects: releasedProjects,
    lists: listsState.lists,
    activeList,
    copied,
    onSelectList: (id: string) => listsStore.set((s) => ({ ...s, active: id })),
    onCreateList: () => createList(`Watchlist ${listsState.lists.length + 1}`, []),
    onRenameList: (id: string, name: string) => updateList(id, (l) => ({ ...l, name })),
    onDuplicateList: (l: CustomList) => createList(`${l.name} (copy)`, [...l.items]),
    onDeleteList: (id: string) =>
      listsStore.set((s) => {
        const lists = s.lists.filter((l) => l.id !== id);
        return { active: s.active === id ? (lists[0]?.id ?? null) : s.active, lists };
      }),
    onAddToList: (id: string) => activeList && updateList(activeList.id, (l) => (l.items.includes(id) ? l : { ...l, items: [...l.items, id] })),
    onExportList: (l: CustomList) => {
      const blob = new Blob(
        [
          JSON.stringify(
            {
              name: l.name,
              exported: new Date().toISOString(),
              source: "MCU Explorer Watch Guide",
              items: l.items.map((id, i) => ({ order: i + 1, id, title: ix.project.get(id)?.title ?? id, release: ix.project.get(id)?.release ?? null })),
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${l.name.replace(/[^\w-]+/g, "-").toLowerCase() || "watchlist"}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    },
    onShareList: (l: CustomList) => copyText(`${window.location.origin}/watch-guide?${encodeShare(l)}`, "link"),
  };
  const custom = path.id === "custom";
  const fixedList = !!pathById(pathId).items;
  const fixedSource = pathById(pathId).source ?? null;
  const planName = custom ? (activeList?.name ?? "Custom watchlist") : path.name;
  const activeFilters = filtersActive(filters) ? countFilters(filters) : 0;
  const lastEp = last?.episode ? (episodesById.get(last.project) ?? episodesOf(data, last.project, today)).find((e) => e.key === last.episode) : undefined;

  return (
    <div>
      {/* ---------- Header: what the plan is, how far along you are, what to watch next ---------- */}
      <section className="card relative isolate mb-5 overflow-hidden" aria-labelledby="wg-title">
        {coverSrc && (
          <div aria-hidden className="absolute inset-y-0 right-0 -z-10 w-full sm:w-[55%]">
            {/* eslint-disable-next-line @next/next/no-img-element -- local artwork used as a backdrop */}
            <img src={coverSrc} alt="" className="size-full object-cover object-[50%_22%] opacity-35" />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--surface)_0%,rgb(18_18_23/0.88)_40%,rgb(18_18_23/0.3)_100%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--surface)_0%,transparent_70%)]" />
          </div>
        )}
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <div className="min-w-0 flex-1 lg:max-w-xl">
            <h1 id="wg-title" className="display text-4xl sm:text-5xl">
              Watch Guide
            </h1>
            <p className="text-muted mt-1 text-sm">Pick what you want to watch below, then tick titles off as you go. Progress is saved in this browser.</p>
            <p className="mt-4 text-sm" data-testid="plan-summary">
              <span className="font-semibold">{planName}</span>
              {goalTitle && (
                <>
                  <span className="text-dim"> · ready for </span>
                  <span className="text-accent font-semibold">{goalTitle}</span>
                </>
              )}
              <span className="text-dim">
                {" "}
                · {stats.count} titles · {formatMinutes(stats.total, stats.estimated)}
              </span>
            </p>
            <div className="mt-3 flex items-center gap-3">
              <div className="bg-surface-2 h-2 flex-1 overflow-hidden rounded-full" role="progressbar" aria-label="Plan progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--accent-strong))] transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
              </div>
              <p className="shrink-0 text-xs" data-testid="progress-panel">
                <span className="font-semibold" data-testid="progress-percent">
                  {pct}%
                </span>
                <span className="text-dim">
                  {" "}
                  · {stats.done}/{stats.count} watched
                  {stats.done > 0 && stats.done < stats.count && <> · {formatMinutes(Math.round(stats.remaining), stats.estimated)} left</>}
                </span>
              </p>
            </div>
            <p className="text-dim mt-2 text-xs" data-testid="continue-panel">
              {last ? (
                <>
                  Last watched:{" "}
                  <Link href={`/projects/${last.project}`} className="link text-muted">
                    {ix.project.get(last.project)?.title}
                  </Link>
                  {lastEp && ` · S${lastEp.season}·E${lastEp.number}`} · {formatDate(last.at.slice(0, 10))}
                </>
              ) : (
                "Nothing marked as watched yet."
              )}
            </p>
          </div>
          {next ? (
            <div className="flex flex-col items-start gap-2 lg:items-end">
              <button type="button" onClick={() => goTo(next.project.id)} className="bg-accent hover:bg-accent-strong inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_30px_rgb(229_72_77/0.35)] transition-colors">
                <Play className="size-4 fill-current" />
                {stats.done ? "Continue watching" : "Start watching"}
              </button>
              <p className="text-dim text-xs">
                Next: <span className="text-muted">{next.project.title}</span>
                {nextEpisode && ` · S${nextEpisode.season}·E${nextEpisode.number}`}
              </p>
            </div>
          ) : (
            stats.count > 0 && <p className="text-accent animate-rise text-sm font-semibold">Plan complete. Every released title watched.</p>
          )}
        </div>
      </section>

      {shared && sharedValid.length > 0 && !dismissedShare && (
        <div className="card border-accent/50 mb-5 flex flex-wrap items-center justify-between gap-3 p-4 text-sm" role="region" aria-label="Shared watchlist">
          <p>
            Someone shared a watchlist with you: <span className="font-semibold">{shared.name}</span> ({sharedValid.length} titles).
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="chip"
              data-active="true"
              onClick={() => {
                createList(shared.name, sharedValid);
                setPlan((p) => ({ ...p, path: "custom", mode: "custom" }));
                setDismissedShare(true);
                window.history.replaceState(null, "", "/watch-guide");
              }}
            >
              <Plus className="size-3" /> Add to my watchlists
            </button>
            <button type="button" className="chip" onClick={() => setDismissedShare(true)}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* ---------- Setup: three plain questions ---------- */}
      <section id="wg-setup" className="card mb-6 p-4 sm:p-5" aria-label="Set up your plan">
        <Step n={1} title="What do you want to watch?">
          <PathPicker pathId={path.id} onPath={choosePath} />
        </Step>
        <div className="border-line mt-5 grid gap-5 border-t pt-5 md:grid-cols-2">
          {custom ? (
            <Step n={2} title="Your list">
              <ListSummary
                lists={listsState.lists}
                activeList={activeList}
                onSelect={listProps.onSelectList}
                onCreate={listProps.onCreateList}
                onManage={() => setListsOpen(true)}
              />
            </Step>
          ) : fixedList ? (
            <Step n={2} title="Where this list comes from">
              <SourceNote source={fixedSource} />
            </Step>
          ) : (
            <Step n={2} title="Getting ready for a release?">
              <GoalPicker data={data} projects={releasedProjects} targets={targets} onTargets={setTargets} />
            </Step>
          )}
          <Step n={3} title="In what order?">
            <ModePicker modes={custom ? ["custom", "release", "chronological", "story"] : ["release", "chronological", "story"]} mode={mode} onMode={(m) => setPlan((p) => ({ ...p, mode: m }))} />
          </Step>
        </div>
      </section>

      {/* ---------- Watchlist ---------- */}
      <section aria-label="Your watchlist" className="mx-auto min-w-0 max-w-5xl">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div>
            <h2 className="display text-3xl">Your watchlist</h2>
            <p className="text-muted text-sm" role="status" data-testid="watchlist-count">
              {stats.count} titles · {stats.done} watched
              {shown.length !== stats.count && ` · showing ${shown.length}`}
            </p>
          </div>
          <div className="text-dim flex flex-wrap gap-x-1 text-xs">
            <button type="button" className="hover:text-fg inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2" onClick={() => copyText(listText(), "list")} disabled={!ordered.length}>
              {copied === "list" ? <Check className="size-3.5" /> : <ClipboardCopy className="size-3.5" />}
              {copied === "list" ? "Copied" : "Copy list"}
            </button>
            {custom ? (
              <button type="button" className="hover:text-fg inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2" onClick={() => setListsOpen(true)}>
                <Pencil className="size-3.5" /> Edit lists
              </button>
            ) : (
              <button type="button" className="hover:text-fg inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2" onClick={saveAsList} disabled={!ordered.length}>
                <Save className="size-3.5" /> Save as custom list
              </button>
            )}
            <ConfirmButton
              className="hover:text-fg inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 disabled:opacity-40"
              confirm={`Clear watched status for the ${stats.count} titles in this plan? Other titles keep theirs.`}
              onConfirm={resetPlanProgress}
              disabled={!stats.done && !ordered.some((w) => completionById.get(w.project.id)!.fraction > 0)}
            >
              <RotateCcw className="size-3.5" /> Reset progress
            </ConfirmButton>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <input
            className="field !w-auto min-w-[180px] flex-1"
            type="search"
            placeholder="Search this watchlist…"
            aria-label="Search this watchlist"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select className="field !w-auto" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort watchlist">
            {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {k === "order" ? `${SORT_LABEL[k]} (${MODE_LABEL[mode].toLowerCase()})` : SORT_LABEL[k]}
              </option>
            ))}
          </select>
          <button type="button" className="chip min-h-10" aria-haspopup="dialog" onClick={() => setDrawer(true)} data-active={activeFilters > 0 || undefined}>
            <SlidersHorizontal className="size-3.5" /> Filters{activeFilters > 0 && ` · ${activeFilters}`}
          </button>
          {(filtersActive(filters) || query) && (
            <button type="button" className="chip min-h-10" onClick={() => (setFilters(NO_FILTERS), setQuery(""))}>
              <X className="size-3" /> Clear filters
            </button>
          )}
        </div>

        {ordered.length === 0 ? (
          <div className="card text-muted p-10 text-center text-sm">
            {custom ? (
              <>
                This list is empty.{" "}
                <button type="button" className="link" onClick={() => setListsOpen(true)}>
                  Add titles
                </button>
              </>
            ) : (
              "Nothing matches this plan yet. Try another path or goal."
            )}
          </div>
        ) : shown.length === 0 ? (
          <div className="card text-muted p-10 text-center text-sm">No titles match these filters.</div>
        ) : (
          <ol className="flex flex-col gap-2.5" data-testid="watchlist">
            {shown.map((w) => {
              const id = w.project.id;
              const nb = neighbours.get(id)!;
              const n = numberOf.get(id)!;
              return (
                <WatchCard
                  key={id}
                  item={w}
                  number={n}
                  color={universes.get(w.project.universe)?.color ?? "#888"}
                  universe={universeLabel(w.project.universe)}
                  canon={data.canon[id]}
                  time={timeById.get(id)!}
                  episodes={episodesById.get(id)!}
                  completion={completionById.get(id)!}
                  watchedEpisodes={eps}
                  prev={nb.prev}
                  next={nb.next}
                  country={country}
                  highlight={highlight === id}
                  open={openCards.has(id)}
                  onOpen={openCard}
                  onToggle={toggleProject}
                  onToggleEpisode={toggleEpisode}
                  onToggleSeason={toggleSeason}
                  edit={
                    custom && activeList
                      ? { onMove: moveItem, onRemove: removeItem, first: n === 1, last: n === ordered.length, canMove: mode === "custom" && sort === "order" }
                      : undefined
                  }
                />
              );
            })}
          </ol>
        )}
        {custom && mode !== "custom" && <p className="text-dim mt-3 text-xs">Choose “Your order” in step 3 to rearrange this list.</p>}
        {stats.estimated && <p className="text-dim mt-3 text-xs">Film runtimes are exact. Series time is estimated at about 50 minutes per live-action and 30 per animated episode.</p>}
      </section>

      {drawer && (
        <Dialog label="Filters and options" onClose={() => setDrawer(false)}>
          <FilterPanel
            data={data}
            filters={filters}
            years={years}
            legacy={plan.legacy}
            country={country}
            onFilters={setFilters}
            onLegacy={(v) => setPlan((p) => ({ ...p, legacy: v }))}
            onCountry={setCountry}
            onReset={() => setFilters(NO_FILTERS)}
          />
        </Dialog>
      )}
      {listsOpen && (
        <Dialog label="Your watchlists" onClose={() => setListsOpen(false)}>
          <ListManager {...listProps} />
        </Dialog>
      )}
    </div>
  );
}

function countFilters(f: Filters) {
  return f.kinds.length + f.relevance.length + (f.status !== "all" ? 1 : 0) + (f.universe ? 1 : 0) + (f.from != null ? 1 : 0) + (f.to != null ? 1 : 0);
}

// ---------- Setup steps ----------

function SourceNote({ source }: { source: { label: string; url: string; checked: string } | null }) {
  return (
    <>
      <p className="text-muted text-sm">The studio&apos;s own list, shown exactly as published, with nothing added or removed.</p>
      {source && (
        <p className="text-dim mt-2 text-xs">
          Source:{" "}
          <a href={source.url} target="_blank" rel="noopener noreferrer" className="link">
            {source.label}
          </a>{" "}
          · checked {formatDate(source.checked)}
        </p>
      )}
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="bg-accent-soft text-accent grid size-6 place-items-center rounded-full font-mono text-[11px]">{n}</span>
        {title}
      </h2>
      {children}
    </div>
  );
}

function PathPicker({ pathId, onPath }: { pathId: PathId; onPath: (id: PathId) => void }) {
  return (
    <div
      className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 md:grid-cols-3"
      role="radiogroup"
      aria-label="Viewing path"
    >
      {PATHS.map((p) => {
        const thumb = p.cover ? posterSrc(p.cover, "thumb") : null;
        const on = pathId === p.id;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={p.name}
            onClick={() => onPath(p.id)}
            className={cn(
              "group relative isolate flex min-h-[84px] w-[11.5rem] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-xl border p-3 text-left transition-colors sm:w-auto",
              on ? "border-accent ring-accent/40 ring-1" : "border-line hover:border-line-strong",
            )}
          >
            {thumb && (
              // eslint-disable-next-line @next/next/no-img-element -- 96 px local thumbnail
              <img src={thumb} alt="" loading="lazy" className={cn("absolute inset-0 -z-10 size-full object-cover transition-opacity", on ? "opacity-40" : "opacity-20 group-hover:opacity-35")} />
            )}
            <span className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgb(6_6_8/0.95)_20%,rgb(6_6_8/0.35))]" />
            {on && (
              <span className="bg-accent absolute top-2 right-2 grid size-5 place-items-center rounded-full text-white">
                <Check className="size-3" />
              </span>
            )}
            {p.items && <span className="bg-accent mb-1.5 self-start rounded px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-white uppercase">Official list</span>}
            <span className="text-[13px] leading-tight font-semibold">{p.name.replace(/^Official: /, "")}</span>
            <span className="text-muted mt-1 line-clamp-2 text-[11px] leading-snug">{p.blurb}</span>
          </button>
        );
      })}
    </div>
  );
}

function GoalPicker({ data, projects, targets, onTargets }: { data: Dataset; projects: Project[]; targets: string[]; onTargets: (t: string[]) => void }) {
  const ix = indexOf(data);
  const targetSet = useMemo(() => new Set(targets), [targets]);
  const quick = GOALS.filter((g) => ix.project.has(g));
  const custom = targets.filter((t) => !quick.includes(t));
  return (
    <div className="flex flex-col gap-2.5">
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&>*]:shrink-0" aria-label="Your goals">
        <button type="button" className="chip" aria-pressed={!targets.length} onClick={() => onTargets([])}>
          No, show everything
        </button>
        {quick.map((g) => (
          <button key={g} type="button" className="chip" aria-pressed={targets.includes(g)} onClick={() => onTargets(targets.includes(g) ? targets.filter((x) => x !== g) : [g])}>
            {ix.project.get(g)!.title}
          </button>
        ))}
        {custom.map((t) => (
          <span key={t} className="chip" data-active="true">
            {ix.project.get(t)?.title}
            <button type="button" className="hit-44" aria-label={`Remove goal ${ix.project.get(t)?.title}`} onClick={() => onTargets(targets.filter((x) => x !== t))}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      <ProjectPicker projects={projects} exclude={targetSet} label="Add a goal" placeholder="Or search any film or series…" onPick={(id) => onTargets([...targets, id])} />
      <p className="text-dim text-xs">The list keeps only what leads into it, through confirmed story connections.</p>
    </div>
  );
}

function ModePicker({ modes, mode, onMode }: { modes: ViewingMode[]; mode: ViewingMode; onMode: (m: ViewingMode) => void }) {
  return (
    <div>
      <div className="bg-raised grid gap-1 rounded-xl p-1" role="radiogroup" aria-label="Viewing mode" style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}>
        {modes.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => onMode(m)}
            className={cn("min-h-10 rounded-lg px-2 py-1.5 text-xs leading-tight transition-colors", mode === m ? "bg-accent-soft text-fg ring-accent/60 ring-1" : "text-muted hover:text-fg")}
          >
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>
      <p className="text-dim mt-2 text-xs">{MODE_HINT[mode]}</p>
    </div>
  );
}

function ListSummary(props: { lists: CustomList[]; activeList: CustomList | null; onSelect: (id: string) => void; onCreate: () => void; onManage: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      {props.lists.length ? (
        <select className="field" aria-label="Watchlist" value={props.activeList?.id ?? ""} onChange={(e) => props.onSelect(e.target.value)}>
          {props.lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} · {l.items.length} titles
            </option>
          ))}
        </select>
      ) : (
        <p className="text-dim text-xs">You have no lists yet. Use “Save as custom list” on any path, or start an empty one.</p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className="chip" onClick={props.onManage}>
          <Pencil className="size-3" /> Add titles, rename, share…
        </button>
        <button type="button" className="chip" onClick={props.onCreate}>
          <Plus className="size-3" /> New list
        </button>
      </div>
    </div>
  );
}

// ---------- Dialogs ----------

function Dialog({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  // Rendered at the document root: an animated (transformed) page wrapper would otherwise become the
  // containing block for position: fixed and push the dialog off screen.
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal aria-label={label} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <button type="button" className="absolute inset-0 bg-black/60" aria-label={`Close ${label.toLowerCase()}`} tabIndex={-1} onClick={onClose} />
      <div
        className="glass absolute inset-x-2 bottom-2 max-h-[85dvh] overflow-y-auto rounded-2xl p-4 sm:inset-x-auto sm:top-1/2 sm:left-1/2 sm:bottom-auto sm:w-[30rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:p-5"
        data-lenis-prevent
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">{label}</h2>
          <button type="button" className="chip" onClick={onClose} autoFocus>
            <Check className="size-3" /> Done
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-line border-t pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-dim mb-2 text-xs font-medium">{title}</h3>
      {children}
    </section>
  );
}

function FilterPanel(props: {
  data: Dataset;
  filters: Filters;
  years: number[];
  legacy: boolean;
  country: string;
  onFilters: (f: Filters) => void;
  onLegacy: (v: boolean) => void;
  onCountry: (c: string) => void;
  onReset: () => void;
}) {
  const { data, filters: f, onFilters } = props;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <div className="flex flex-col gap-4 text-sm">
      <Group title="Show">
        <div className="flex flex-wrap gap-1.5" aria-label="Watched status">
          {(["all", "unwatched", "watched"] as const).map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={f.status === s} onClick={() => onFilters({ ...f, status: s })}>
              {s === "all" ? "All" : s === "watched" ? "Watched" : "Unwatched"}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Type">
        <div className="flex flex-wrap gap-1.5" aria-label="Type">
          {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={f.kinds.includes(k)} onClick={() => onFilters({ ...f, kinds: toggle(f.kinds, k) })}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </Group>
      <Group title="How important to the story">
        <div className="flex flex-wrap gap-1.5" aria-label="Importance">
          {(Object.keys(RELEVANCE_LABEL) as Relevance[]).map((r) => (
            <button key={r} type="button" className="chip" title={RELEVANCE_DEFINITION[r]} aria-pressed={f.relevance.includes(r)} onClick={() => onFilters({ ...f, relevance: toggle(f.relevance, r) })}>
              <span className="size-1.5 rounded-full" style={{ background: RELEVANCE_COLOR[r] }} />
              {RELEVANCE_LABEL[r]}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Universe and years">
        <select className="field" aria-label="Universe" value={f.universe} onChange={(e) => onFilters({ ...f, universe: e.target.value })}>
          <option value="">Every universe</option>
          {selectableUniverses(data).map((u) => (
            <option key={u.id} value={u.id}>
              {earthNumber(u) ? `${earthNumber(u)} · ${u.name}` : u.name}
            </option>
          ))}
        </select>
        <div className="mt-2 flex items-center gap-2">
          <select className="field" aria-label="From year" value={f.from ?? ""} onChange={(e) => onFilters({ ...f, from: e.target.value ? Number(e.target.value) : null })}>
            <option value="">From any year</option>
            {props.years.map((y) => (
              <option key={y} value={y}>
                From {y}
              </option>
            ))}
          </select>
          <select className="field" aria-label="To year" value={f.to ?? ""} onChange={(e) => onFilters({ ...f, to: e.target.value ? Number(e.target.value) : null })}>
            <option value="">To any year</option>
            {props.years.map((y) => (
              <option key={y} value={y}>
                To {y}
              </option>
            ))}
          </select>
        </div>
      </Group>
      <Group title="Options">
        <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={props.legacy} onChange={(e) => props.onLegacy(e.target.checked)} />
          <span>
            Include Fox, Sony and other non-MCU films and series
            <span className="text-dim block">Only where a confirmed connection or the path calls for them.</span>
          </span>
        </label>
        <label className="text-dim mt-3 block text-xs">
          Streaming country, for “Where to watch”
          <select className="field mt-1" value={props.country} onChange={(e) => props.onCountry(e.target.value)} aria-label="Streaming country">
            {COUNTRIES.map(([c, n]) => (
              <option key={c} value={c}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </Group>
      {filtersActive(f) && (
        <button type="button" className="chip self-start" onClick={props.onReset}>
          <X className="size-3" /> Clear filters
        </button>
      )}
    </div>
  );
}

function ListManager(props: {
  projects: Project[];
  lists: CustomList[];
  activeList: CustomList | null;
  copied: string | null;
  onSelectList: (id: string) => void;
  onCreateList: () => void;
  onRenameList: (id: string, name: string) => void;
  onDuplicateList: (l: CustomList) => void;
  onDeleteList: (id: string) => void;
  onAddToList: (id: string) => void;
  onExportList: (l: CustomList) => void;
  onShareList: (l: CustomList) => void;
}) {
  const listSet = useMemo(() => new Set(props.activeList?.items ?? []), [props.activeList]);
  const [renaming, setRenaming] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4 text-sm">
      {props.activeList && (
        <Group title={`Add to “${props.activeList.name}”`}>
          <ProjectPicker projects={props.projects} exclude={listSet} label="Add a title to this list" placeholder="Search a film or series…" onPick={props.onAddToList} />
        </Group>
      )}
      <Group title="Your lists">
        <div className="flex flex-col gap-1">
          {props.lists.map((l) => (
            <div key={l.id} className={cn("flex items-center gap-1 rounded-lg border px-2 py-1", l.id === props.activeList?.id ? "border-accent/60 bg-accent-soft" : "border-line")}>
              {renaming === l.id ? (
                <form
                  className="flex flex-1 gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = new FormData(e.currentTarget).get("name")?.toString().trim();
                    if (v) props.onRenameList(l.id, v.slice(0, 80));
                    setRenaming(null);
                  }}
                >
                  <input name="name" defaultValue={l.name} className="field !py-1 !text-xs" aria-label="Watchlist name" autoFocus maxLength={80} />
                  <button type="submit" className="chip">
                    Save
                  </button>
                </form>
              ) : (
                <>
                  <button type="button" className="min-h-9 min-w-0 flex-1 truncate text-left text-xs" onClick={() => props.onSelectList(l.id)} aria-pressed={l.id === props.activeList?.id}>
                    {l.name} <span className="text-dim">· {l.items.length}</span>
                  </button>
                  <button type="button" className="text-dim hover:text-fg p-2" aria-label={`Rename ${l.name}`} title="Rename" onClick={() => setRenaming(l.id)}>
                    <Pencil className="size-3" />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" className="chip" onClick={props.onCreateList}>
            <Plus className="size-3" /> New list
          </button>
          {props.activeList && (
            <>
              <button type="button" className="chip" onClick={() => props.onDuplicateList(props.activeList!)}>
                <Copy className="size-3" /> Duplicate
              </button>
              <button type="button" className="chip" onClick={() => props.onExportList(props.activeList!)}>
                <Download className="size-3" /> Export
              </button>
              <button type="button" className="chip" onClick={() => props.onShareList(props.activeList!)}>
                {props.copied === "link" ? <Check className="size-3" /> : <Link2 className="size-3" />}
                {props.copied === "link" ? "Link copied" : "Copy share link"}
              </button>
              <ConfirmButton confirm={`Delete “${props.activeList.name}”? Watched progress is kept.`} onConfirm={() => props.onDeleteList(props.activeList!.id)}>
                <Trash2 className="size-3" /> Delete
              </ConfirmButton>
            </>
          )}
        </div>
      </Group>
    </div>
  );
}
