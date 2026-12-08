import { seasonState } from "./season";
import {
  buildDataset,
  OUT_STATUSES,
  type Dataset,
  type Episode,
  type HistoryEntry,
  type Project,
  type ProjectStatus,
  type RawData,
  type ReviewFile,
  type VerificationFile,
} from "../schema";
import {
  fetchCategoryMembers,
  fetchPages,
  minutes,
  parseEpisodes,
  parseInfobox,
  plain,
  usDate,
  type WikiPage,
} from "./wiki";

/**
 * The refresh pipeline. Given the current data and a page fetcher, it produces updated data
 * plus an audit trail. Merge rules:
 *
 *  1. Episode lists come from the reference and are updated in place (titles, dates, credits);
 *     curated per-episode fields (characters, connections) are kept.
 *  2. Statuses only advance on dates: a dated film becomes "released" once its date has
 *     passed; a series becomes "ongoing"/"completed" from its episodes.
 *  3. Curated facts (release dates, runtimes, credits) are never overwritten. A disagreement
 *     with the reference is recorded as a conflict for review.
 *  4. Titles listed by the reference but missing here become candidates for review.
 *  5. If anything throws, nothing is written except the failure in the sync state.
 */

/** Reference categories scanned for titles that are not in the database yet. */
export const CANDIDATE_CATEGORIES = [
  "Marvel Cinematic Universe films",
  "Marvel Cinematic Universe television series",
  "Marvel Cinematic Universe: Phase Six films",
  "Marvel Cinematic Universe: Phase Six television series",
];

export interface SyncResult {
  data: RawData;
  changes: HistoryEntry[];
  summary: Record<string, number>;
}

type Fetcher = (titles: string[]) => Promise<Map<string, WikiPage>>;
type CategoryFetcher = (category: string) => Promise<string[]>;

const PRE_RELEASE: ProjectStatus[] = ["upcoming", "in-production", "post-production", "in-development", "delayed"];
const wikiUrl = (page: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, "_"))}`;
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+—\s+season\s+\d+$/, "")
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Turns a validated dataset back into the raw file shapes (used by the database adapter). */
export function datasetToRaw(d: Dataset): RawData {
  const byCanon = new Map<string, { projects: string[] } & Record<string, unknown>>();
  for (const [pid, c] of Object.entries(d.canon)) {
    const key = JSON.stringify(c);
    const g = byCanon.get(key) ?? { ...c, projects: [] };
    g.projects.push(pid);
    byCanon.set(key, g);
  }
  return {
    projects: d.projects,
    seasons: d.seasons,
    characters: d.characters,
    connections: { connections: d.connections },
    canon: { lastVerified: d.lastVerified.canon, classifications: [...byCanon.values()] },
    universes: d.universes,
    storylines: d.storylines,
    sources: d.sources,
    upcoming: { lastVerified: d.lastVerified.upcoming, entries: d.upcoming, alsoListed: d.alsoListed },
    history: d.history,
    review: d.review,
    verification: d.verification,
    syncState: d.syncState,
  };
}

export async function runSync(
  current: RawData,
  opts: { today?: string; now?: string; fetcher?: Fetcher; categories?: CategoryFetcher } = {},
): Promise<SyncResult> {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const now = opts.now ?? new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const fetcher = opts.fetcher ?? ((t: string[]) => fetchPages(t));
  const categories = opts.categories ?? fetchCategoryMembers;
  // Work on a validated deep copy; the input is never mutated.
  const data = buildDataset(structuredClone(current));
  const changes: HistoryEntry[] = [];
  // Ids must be unique across the whole log (the database enforces it), so skip any in use.
  const usedIds = new Set(data.history.map((h) => h.id));
  let seq = 0;
  const nextId = () => {
    let id: string;
    do id = `sync-${now.slice(0, 10)}-${String(++seq).padStart(4, "0")}`;
    while (usedIds.has(id));
    usedIds.add(id);
    return id;
  };
  const record = (e: Omit<HistoryEntry, "id" | "at" | "origin">) =>
    changes.push({ id: nextId(), at: now, origin: "sync", ...e });
  const review: ReviewFile = structuredClone(data.review);
  const flag = (c: Omit<ReviewFile["conflicts"][number], "id" | "detected">) => {
    const key = `${c.ref}|${c.field}|${JSON.stringify(c.proposed)}`;
    if (review.conflicts.some((x) => `${x.ref}|${x.field}|${JSON.stringify(x.proposed)}` === key)) return;
    review.conflicts.push({ id: `conflict-${review.conflicts.length + 1}-${c.ref}`, detected: today, ...c });
    record({
      kind: "flagged",
      entity: c.entity as HistoryEntry["entity"],
      ref: c.ref,
      field: c.field,
      previous: c.current,
      next: c.proposed,
      source: c.proposedSource,
      note: c.note,
    });
  };

  const titles = new Set<string>();
  for (const s of data.seasons) if (s.wikipedia) titles.add(s.wikipedia);
  for (const p of data.projects) if (p.wikipedia) titles.add(p.wikipedia);
  const pages = await fetcher([...titles]);
  const summary: Record<string, number> = { pagesFetched: [...pages.values()].filter((p) => p.wikitext).length };

  // ---- 1. Episodes
  let episodesChanged = 0;
  for (const season of data.seasons) {
    if (!season.wikipedia) continue;
    const page = pages.get(season.wikipedia);
    const ref = `${season.project}#${season.season}`;
    if (!page?.wikitext) {
      flag({
        entity: "season",
        ref,
        field: "episodes",
        current: season.episodes.length,
        proposed: null,
        proposedSource: wikiUrl(season.wikipedia),
        note: "Reference page could not be read; existing episodes kept.",
      });
      continue;
    }
    let parsed = parseEpisodes(page.wikitext);
    if (season.section)
      parsed = parsed.filter((e) => e.section.toLowerCase().startsWith(season.section!.toLowerCase()));
    if (!parsed.length) {
      if (season.episodes.length)
        flag({
          entity: "season",
          ref,
          field: "episodes",
          current: season.episodes.length,
          proposed: 0,
          proposedSource: page.url,
          note: "Reference lists no episodes for this season; existing list kept.",
        });
      continue;
    }
    // In-season numbering: trust EpisodeNumber2 when present, else position.
    const incoming: Episode[] = parsed.map((e, i) => ({
      number: e.number && parsed.filter((x) => x.number === e.number).length === 1 ? e.number : i + 1,
      overall: e.overall,
      title: e.title || "TBA",
      date: e.date,
      directedBy: e.directedBy,
      writtenBy: e.writtenBy,
      characters: [],
      connections: [],
    }));
    const firstImport = season.episodes.length === 0;
    const merged: Episode[] = incoming.map((inc) => {
      const old = season.episodes.find((e) => e.number === inc.number);
      if (!old) {
        if (!firstImport) {
          record({ kind: "added", entity: "episode", ref: `${ref}.${inc.number}`, next: inc.title, source: page.url });
          episodesChanged++;
        }
        return inc;
      }
      for (const field of ["title", "date", "directedBy", "writtenBy"] as const) {
        if (old[field] === inc[field] || (field === "title" && inc.title === "TBA")) continue;
        record({
          kind: "changed",
          entity: "episode",
          ref: `${ref}.${inc.number}`,
          field,
          previous: old[field],
          next: inc[field],
          source: page.url,
        });
        episodesChanged++;
      }
      return {
        ...inc,
        title: inc.title === "TBA" ? old.title : inc.title,
        characters: old.characters,
        connections: old.connections,
      };
    });
    for (const old of season.episodes)
      if (!merged.some((e) => e.number === old.number)) {
        merged.push(old);
        flag({
          entity: "episode",
          ref: `${ref}.${old.number}`,
          field: "presence",
          current: old.title,
          proposed: null,
          proposedSource: page.url,
          note: "Episode no longer listed by the reference; kept until reviewed.",
        });
      }
    merged.sort((a, b) => a.number - b.number);
    if (firstImport) {
      record({
        kind: "added",
        entity: "season",
        ref,
        next: `${merged.length} episodes`,
        source: page.url,
        note: "Episode list imported.",
      });
      episodesChanged += merged.length;
    }
    if (season.announcedEpisodes != null && merged.length > season.announcedEpisodes)
      flag({
        entity: "season",
        ref,
        field: "announcedEpisodes",
        current: season.announcedEpisodes,
        proposed: merged.length,
        proposedSource: page.url,
        note: "The reference lists more episodes than were announced.",
      });
    season.episodes = merged;
    season.checked = today;
  }
  summary.episodesChanged = episodesChanged;

  // ---- 2. Statuses from dates
  const seasonsOf = (pid: string) => data.seasons.filter((s) => s.project === pid);
  let statusChanges = 0;
  const setStatus = (p: Project, status: ProjectStatus, note: string) => {
    if (p.status === status) return;
    const kind = status === "released" ? "released" : status === "completed" ? "completed" : "status";
    record({ kind, entity: "project", ref: p.id, field: "status", previous: p.status, next: status, note });
    p.status = status;
    if ((OUT_STATUSES as readonly string[]).includes(status)) delete p.statusNote;
    statusChanges++;
  };
  for (const p of data.projects) {
    if (p.status === "cancelled" || p.status === "unconfirmed") continue;
    const ss = seasonsOf(p.id);
    if (ss.length) {
      const states = ss.map((s) => seasonState(s, today));
      const firstDate =
        ss
          .flatMap((s) => s.episodes.map((e) => e.date))
          .filter(Boolean)
          .sort()[0] ?? null;
      if (
        firstDate &&
        p.release !== firstDate &&
        (!p.release || !(OUT_STATUSES as readonly string[]).includes(p.status))
      ) {
        if (p.release && !(OUT_STATUSES as readonly string[]).includes(p.status))
          flag({
            entity: "project",
            ref: p.id,
            field: "release",
            current: p.release,
            proposed: firstDate,
            proposedSource: wikiUrl(ss[0].wikipedia ?? ""),
            note: "Premiere date listed by the reference differs from ours.",
          });
        else if (!p.release) {
          record({
            kind: "changed",
            entity: "project",
            ref: p.id,
            field: "release",
            previous: null,
            next: firstDate,
            source: wikiUrl(ss[0].wikipedia ?? ""),
          });
          p.release = firstDate;
        }
      }
      if (states.some((s) => s.state === "ongoing")) setStatus(p, "ongoing", "Episodes are being released.");
      else if (states.some((s) => s.released > 0) && states.every((s) => s.state === "completed" || s.total === 0))
        setStatus(p, "completed", "All announced episodes have been released.");
    } else if (PRE_RELEASE.includes(p.status) && p.release && p.release <= today) {
      setStatus(p, "released", "Release date has passed.");
    } else if (p.status === "released" && p.release && p.release > today) {
      flag({
        entity: "project",
        ref: p.id,
        field: "status",
        current: p.status,
        proposed: "upcoming",
        proposedSource: "release date",
        note: "Marked released but its release date is in the future.",
      });
    }
  }
  summary.statusChanges = statusChanges;

  // ---- 3. Audit project facts against the reference
  const verification: VerificationFile = { checked: today, projects: {} };
  // A reference page shared by several projects (e.g. specials listed on their parent series'
  // page) can't confirm any one project's dates or episode count.
  const pageUse = new Map<string, number>();
  for (const p of data.projects) if (p.wikipedia) pageUse.set(p.wikipedia, (pageUse.get(p.wikipedia) ?? 0) + 1);
  const surname = (n: string) => norm(n).split(" ").at(-1) ?? "";
  for (const p of data.projects) {
    if (!p.wikipedia) continue;
    const page = pages.get(p.wikipedia);
    if (!page?.wikitext) continue;
    const ib = parseInfobox(page.wikitext)?.params ?? {};
    const checks: VerificationFile["projects"][string]["checks"] = {};
    // Redirects usually point at a section of another article (e.g. a sequel section), whose
    // infobox describes a different work, so they can't verify this project either.
    const isListPage =
      /^(List of|Marvel One-Shots)/.test(page.title) ||
      (pageUse.get(p.wikipedia) ?? 0) > 1 ||
      page.title !== p.wikipedia;
    if (!isListPage) {
      const refRelease = usDate(ib.released ?? ib.release_date ?? ib.first_aired ?? ib.airdate);
      if (refRelease) {
        const ok = refRelease === p.release;
        checks.release = { status: ok ? "match" : "mismatch", ours: p.release, reference: refRelease };
        if (!ok)
          flag({
            entity: "project",
            ref: p.id,
            field: "release",
            current: p.release,
            proposed: refRelease,
            proposedSource: page.url,
            note: "Release date differs from the reference.",
          });
      } else checks.release = { status: "missing", ours: p.release, reference: null };
      if (p.type === "movie" || p.type === "special") {
        const refRuntime = minutes(ib.runtime);
        const ours = Number(p.runtime.match(/(\d+)\s*min/)?.[1]);
        if (refRuntime && ours) {
          checks.runtime = { status: refRuntime === ours ? "match" : "mismatch", ours, reference: refRuntime };
          if (refRuntime !== ours)
            flag({
              entity: "project",
              ref: p.id,
              field: "runtime",
              current: p.runtime,
              proposed: `${refRuntime} min`,
              proposedSource: page.url,
              note: "Runtime differs from the reference.",
            });
        }
        const dirs = plain(ib.director);
        if (dirs && p.directors.length) {
          const missing = p.directors.filter((d) => !norm(dirs).includes(norm(d)) && !norm(dirs).includes(surname(d)));
          checks.directors = { status: missing.length ? "mismatch" : "match", ours: p.directors, reference: dirs };
          if (missing.length)
            flag({
              entity: "project",
              ref: p.id,
              field: "directors",
              current: p.directors,
              proposed: dirs,
              proposedSource: page.url,
              note: "Director credit not found in the reference.",
            });
        }
      }
      const refEpisodes = Number(plain(ib.num_episodes).match(/\d+/)?.[0]);
      const ours = seasonsOf(p.id).reduce((n, s) => n + s.episodes.filter((e) => e.date && e.date <= today).length, 0);
      if (refEpisodes && seasonsOf(p.id).length)
        checks.episodes = { status: refEpisodes === ours ? "match" : "mismatch", ours, reference: refEpisodes };
    }
    verification.projects[p.id] = { url: page.url, revision: page.revisionTimestamp, checks };
  }
  summary.projectsVerified = Object.keys(verification.projects).length;

  // ---- 4. New titles listed by the reference
  // Exact (case-insensitive) title comparison: "Inhumans (film)" is not the Inhumans series.
  const exact = (t: string) => t.toLowerCase().trim();
  const known = new Set(data.projects.map((p) => exact(p.title)));
  const knownPages = new Set(
    [
      ...data.projects.map((p) => p.wikipedia),
      ...data.seasons.map((s) => s.wikipedia),
      ...[...pages.values()].map((p) => p.title),
    ]
      .filter((t): t is string => !!t)
      .map(exact),
  );
  const handled = new Set([...review.candidates.map((c) => c.page), ...review.dismissed.map((d) => d.page)]);
  let candidates = 0;
  for (const category of CANDIDATE_CATEGORIES) {
    const members = await categories(category);
    for (const title of members) {
      if (/^List of /.test(title) || handled.has(title)) continue;
      if (knownPages.has(exact(title)) || known.has(exact(title))) continue;
      handled.add(title);
      review.candidates.push({
        title,
        page: title,
        detected: today,
        from: `https://en.wikipedia.org/wiki/Category:${encodeURIComponent(category.replace(/ /g, "_"))}`,
        note: "Listed by the reference but not in this database.",
      });
      record({
        kind: "flagged",
        entity: "project",
        ref: title,
        note: `New title detected: ${title}`,
        source: wikiUrl(title),
      });
      candidates++;
    }
  }
  summary.candidates = candidates;
  summary.conflicts = review.conflicts.length;
  summary.changes = changes.length;

  const raw = datasetToRaw({ ...data, review, verification });
  raw.history = [...data.history, ...changes];
  return { data: raw, changes, summary };
}
