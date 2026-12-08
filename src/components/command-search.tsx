"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Clapperboard, Clock, Globe2, Loader2, Search, Sparkles, User, Waypoints } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useEffect, useState } from "react";
import type { SearchKind, SearchResult } from "@/lib/derive";
import { cn } from "@/lib/utils";

const KIND: Record<SearchKind, { label: string; icon: typeof Search }> = {
  project: { label: "Project", icon: Clapperboard },
  upcoming: { label: "Upcoming", icon: Clock },
  character: { label: "Character", icon: Sparkles },
  actor: { label: "Actor", icon: User },
  universe: { label: "Universe", icon: Globe2 },
  storyline: { label: "Storyline", icon: Waypoints },
};

async function fetchResults(q: string): Promise<SearchResult[]> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error("Search failed");
  return (await res.json()).results;
}

export function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 150);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["search", debounced],
    queryFn: () => fetchResults(debounced),
    enabled: debounced.length >= 2,
    placeholderData: keepPreviousData,
  });
  const results = debounced.length >= 2 ? (data ?? []) : [];

  const go = (r: SearchResult) => {
    onOpenChange(false);
    setQ("");
    router.push(r.href);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="glass fixed top-[12vh] left-1/2 z-50 w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <div className="border-line flex items-center gap-3 border-b px-4">
            {isFetching ? (
              <Loader2 className="text-dim size-4 animate-spin" aria-hidden />
            ) : (
              <Search className="text-dim size-4" aria-hidden />
            )}
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setCursor(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setCursor((c) => Math.min(c + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setCursor((c) => Math.max(c - 1, 0));
                } else if (e.key === "Enter" && results[cursor]) go(results[cursor]);
              }}
              placeholder="Films, series, characters, actors, universes, storylines…"
              aria-label="Search"
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls="search-results"
              className="placeholder:text-dim h-13 flex-1 bg-transparent py-4 text-sm outline-none"
            />
            <kbd className="border-line text-dim rounded border px-1.5 font-mono text-[10px]">Esc</kbd>
          </div>
          <ul id="search-results" role="listbox" data-lenis-prevent className="max-h-[55vh] overflow-y-auto p-2">
            {isError && (
              <li className="text-muted p-4 text-sm">
                Search isn&apos;t responding.{" "}
                <button className="link" onClick={() => refetch()}>
                  Try again
                </button>
              </li>
            )}
            {!isError && debounced.length < 2 && (
              <li className="text-dim p-4 text-sm">
                Type at least two characters. Try “Endgame”, “Yelena” or “Earth-828”.
              </li>
            )}
            {!isError && debounced.length >= 2 && !isFetching && results.length === 0 && (
              <li className="text-muted p-4 text-sm">Nothing matches “{debounced}”.</li>
            )}
            {results.map((r, i) => {
              const Icon = KIND[r.kind].icon;
              return (
                <li key={`${r.kind}-${r.id}`} role="option" aria-selected={i === cursor}>
                  <button
                    onClick={() => go(r)}
                    onMouseEnter={() => setCursor(i)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left",
                      i === cursor && "bg-surface-2",
                    )}
                  >
                    <Icon className="text-dim size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{r.title}</span>
                      <span className="text-dim block truncate text-xs">{r.subtitle}</span>
                    </span>
                    <span className="eyebrow shrink-0">{KIND[r.kind].label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
