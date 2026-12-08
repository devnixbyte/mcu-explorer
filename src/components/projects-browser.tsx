"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { byRelease, filterProjects, type Filters } from "@/lib/derive";
import type { Dataset } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { ProjectCard } from "./bits";
import { activeFilterCount, FilterPanel } from "./filter-panel";

export function ProjectsBrowser({ data, initial }: { data: Dataset; initial: Filters }) {
  const [filters, setFilters] = useState<Filters>(initial);
  const [sort, setSort] = useState<"release" | "newest" | "title">("release");
  const [open, setOpen] = useState(false);
  const uni = useMemo(() => new Map(data.universes.map((u) => [u.id, u.color])), [data]);
  const results = useMemo(() => {
    const list = filterProjects(data, filters).sort(byRelease);
    if (sort === "newest") list.reverse();
    if (sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [data, filters, sort]);
  const count = activeFilterCount(filters);

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      <aside className={cn("card h-fit p-4 lg:sticky lg:top-20 lg:block lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto", open ? "block" : "hidden")} data-lenis-prevent>
        <div className="mb-4 flex items-center justify-between">
          <p className="display text-lg">Filters</p>
          {count > 0 && (
            <button className="link text-xs" onClick={() => setFilters({})}>
              Clear all
            </button>
          )}
        </div>
        <FilterPanel data={data} value={filters} onChange={setFilters} />
      </aside>
      <div>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="relative min-w-52 flex-1">
            <Search className="text-dim pointer-events-none absolute top-2.5 left-3 size-4" aria-hidden />
            <input
              className="field pl-9"
              placeholder="Filter by title, cast or director"
              aria-label="Filter projects by title, cast or director"
              value={filters.q ?? ""}
              onChange={(e) => setFilters({ ...filters, q: e.target.value || undefined })}
            />
          </div>
          <select
            className="field w-auto"
            aria-label="Sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
          >
            <option value="release">Oldest first</option>
            <option value="newest">Newest first</option>
            <option value="title">Title A–Z</option>
          </select>
          <button className="chip lg:hidden" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <SlidersHorizontal className="size-3" /> Filters{count ? ` (${count})` : ""}
          </button>
        </div>
        <p className="eyebrow mb-4" role="status">
          {results.length} of {data.projects.length} projects
        </p>
        {results.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="display text-2xl">No projects match</p>
            <p className="text-muted mt-2 text-sm">Loosen a filter or two and they&apos;ll come back.</p>
            <button className="chip mt-4" onClick={() => setFilters({})}>
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {results.map((p) => (
              <ProjectCard key={p.id} project={p} canon={data.canon[p.id]} color={uni.get(p.universe)!} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
