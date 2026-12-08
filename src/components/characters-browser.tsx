"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { universeLabel } from "@/lib/designations";
import type { Dataset } from "@/lib/schema";
import { Portrait } from "./poster";

export function CharactersBrowser({ data }: { data: Dataset }) {
  const [q, setQ] = useState("");
  const [universe, setUniverse] = useState<string | null>(null);
  const uni = useMemo(() => new Map(data.universes.map((u) => [u.id, u])), [data]);
  const used = data.universes.filter((u) => data.characters.some((c) => c.universe === u.id));
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.characters
      .filter((c) => !universe || c.universe === universe)
      .filter((c) => !s || `${c.name} ${c.alias} ${c.actors.join(" ")}`.toLowerCase().includes(s))
      .sort((a, b) => b.appearances.length - a.appearances.length || a.name.localeCompare(b.name));
  }, [data, q, universe]);

  return (
    <>
      <div className="mb-6 flex flex-col gap-3">
        <div className="relative max-w-md">
          <Search className="text-dim pointer-events-none absolute top-2.5 left-3 size-4" aria-hidden />
          <input
            className="field pl-9"
            placeholder="Search by character, alias or actor"
            aria-label="Search characters"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button className="chip" aria-pressed={universe === null} onClick={() => setUniverse(null)}>
            All universes
          </button>
          {used.map((u) => (
            <button key={u.id} className="chip" aria-pressed={universe === u.id} onClick={() => setUniverse(u.id)}>
              <span className="size-2 rounded-full" style={{ background: u.color }} />
              {u.name}
            </button>
          ))}
        </div>
      </div>
      <p className="eyebrow mb-4" role="status">
        {results.length} characters
      </p>
      {results.length === 0 ? (
        <p className="card text-muted p-8 text-center text-sm">No character matches that search.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((c) => (
            <li key={c.id} className="flex">
              {/* Cards in a row share one height, however long the universe name. */}
              <Link
                href={`/characters/${c.id}`}
                className="card hover:border-line-strong flex w-full items-center gap-3 p-3 transition-colors"
              >
                <Portrait
                  name={c.name}
                  actor={c.actors[0]}
                  color={uni.get(c.universe)!.color}
                  className="w-14 shrink-0 text-[10px]"
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{c.name}</span>
                  <span className="text-muted block truncate text-xs">{c.alias || c.actors[0]}</span>
                  <span className="text-dim mt-0.5 block text-[11px]">
                    {c.appearances.length} appearance{c.appearances.length === 1 ? "" : "s"} ·{" "}
                    {universeLabel(uni.get(c.universe)!)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
