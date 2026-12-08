"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { HistoryEntry, Source } from "@/lib/schema";

const fmt = (v: unknown) =>
  v === undefined || v === null || v === ""
    ? "—"
    : typeof v === "string"
      ? v
      : Array.isArray(v)
        ? v.join(", ")
        : JSON.stringify(v);

/** The full audit log: what changed, from what, to what, and on whose evidence. */
export function HistoryLog({
  entries,
  sources,
  projectIds,
}: {
  entries: HistoryEntry[];
  sources: Pick<Source, "id" | "label" | "url">[];
  projectIds: string[];
}) {
  const [origin, setOrigin] = useState("");
  const [entity, setEntity] = useState("");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(60);
  const srcById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);
  const projects = useMemo(() => new Set(projectIds), [projectIds]);
  const rows = useMemo(
    () =>
      [...entries]
        .reverse()
        .filter(
          (e) =>
            (!origin || e.origin === origin) &&
            (!entity || e.entity === entity) &&
            (!q || `${e.ref} ${e.field ?? ""} ${e.note ?? ""} ${fmt(e.next)}`.toLowerCase().includes(q.toLowerCase())),
        ),
    [entries, origin, entity, q],
  );
  const entities = [...new Set(entries.map((e) => e.entity))].sort();

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label>
          <span className="eyebrow mb-1 block">Origin</span>
          <select className="field w-auto" value={origin} onChange={(e) => setOrigin(e.target.value)}>
            <option value="">All</option>
            <option value="research-audit">Research audit</option>
            <option value="sync">Automated refresh</option>
            <option value="manual">Manual edit</option>
          </select>
        </label>
        <label>
          <span className="eyebrow mb-1 block">What</span>
          <select className="field w-auto" value={entity} onChange={(e) => setEntity(e.target.value)}>
            <option value="">Everything</option>
            {entities.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-48 flex-1">
          <span className="eyebrow mb-1 block">Search</span>
          <input
            className="field"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Project, field or note"
          />
        </label>
      </div>
      <p className="eyebrow mb-2" role="status">
        {rows.length} entries
      </p>
      <div className="overflow-x-auto" data-lenis-prevent>
        <table className="w-full min-w-[760px] text-xs">
          <thead>
            <tr className="eyebrow text-left">
              <th className="py-2 font-normal">Date</th>
              <th className="py-2 font-normal">Change</th>
              <th className="py-2 font-normal">Previous</th>
              <th className="py-2 font-normal">New</th>
              <th className="py-2 font-normal">Source</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map((e) => {
              const s = e.source ? srcById.get(e.source) : undefined;
              const href = s?.url ?? (e.source?.startsWith("http") ? e.source : undefined);
              const ref = e.ref.split(/[#.>]/)[0];
              return (
                <tr key={e.id} className="border-line border-t align-top">
                  <td className="text-dim py-2 pr-3 whitespace-nowrap">
                    {e.at.slice(0, 10)}
                    <span className="block text-[10px]">
                      {e.origin === "sync" ? "refresh" : e.origin.replace("-", " ")}
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    <span className="eyebrow mr-1">{e.kind}</span>
                    {projects.has(ref) ? (
                      <Link className="link" href={`/projects/${ref}`}>
                        {e.ref}
                      </Link>
                    ) : (
                      e.ref
                    )}
                    {e.field && <span className="text-dim"> · {e.field}</span>}
                    {e.note && <span className="text-muted block">{e.note}</span>}
                  </td>
                  <td className="text-muted max-w-48 py-2 pr-3 break-words">{fmt(e.previous)}</td>
                  <td className="max-w-56 py-2 pr-3 break-words">{fmt(e.next)}</td>
                  <td className="py-2">
                    {href ? (
                      <a className="link" href={href} target="_blank" rel="noreferrer">
                        {s?.label ?? new URL(href).hostname}
                      </a>
                    ) : (
                      <span className="text-dim">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {shown < rows.length && (
        <button className="chip mt-3" onClick={() => setShown((n) => n + 100)}>
          Show more ({rows.length - shown} left)
        </button>
      )}
    </div>
  );
}
