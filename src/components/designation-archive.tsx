"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { SourceLink } from "@/components/bits";
import { DesignationBadge } from "@/components/designation";
import { CONTINUITY_TYPE_LABEL, DESIGNATION_TYPE_LABEL, designationKey, designationRows, NO_DESIGNATION, VERIFICATION_LABEL } from "@/lib/designations";
import { DESIGNATION_TYPES, type Dataset, type DesignationType } from "@/lib/schema";
import { cn } from "@/lib/utils";

type Filter = DesignationType | "none";

/**
 * The designation archive table: one row per designation (a universe can have several, kept
 * apart by type), plus a row for every universe without one. Filter by type; type an Earth number
 * to jump straight to its universe.
 */
export function DesignationArchive({ data }: { data: Dataset }) {
  const router = useRouter();
  const rows = useMemo(() => designationRows(data), [data]);
  const src = useMemo(() => new Map(data.sources.map((s) => [s.id, s])), [data]);
  const [off, setOff] = useState<Set<Filter>>(new Set());
  const [query, setQuery] = useState("");
  const count = (f: Filter) => rows.filter((r) => (r.designation?.type ?? "none") === f).length;

  const q = query.trim();
  const key = /\d/.test(q) ? designationKey(q) : "";
  const shown = rows.filter((r) => {
    if (off.has(r.designation?.type ?? "none")) return false;
    if (!q) return true;
    if (key) return !!r.designation && designationKey(r.designation.number).includes(key);
    const t = q.toLowerCase();
    return r.universe.name.toLowerCase().includes(t) || r.universe.tagline.toLowerCase().includes(t) || r.universe.description.toLowerCase().includes(t);
  });
  const exact = key ? rows.find((r) => r.designation && designationKey(r.designation.number) === key) : undefined;

  const toggle = (f: Filter) =>
    setOff((s) => {
      const n = new Set(s);
      if (n.has(f)) n.delete(f);
      else n.add(f);
      return n;
    });

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <form
          className="relative w-full max-w-sm"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (exact) router.push(`/universes/${exact.universe.id}`);
          }}
        >
          <Search className="text-dim pointer-events-none absolute top-2.5 left-3 size-4" aria-hidden />
          <input
            className="field pl-9"
            placeholder="Earth-616, a universe or a franchise…"
            aria-label="Find a designation or universe"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        {exact && (
          <Link href={`/universes/${exact.universe.id}`} className="chip" data-active>
            Open {exact.designation!.number} · {exact.universe.name} →
          </Link>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Designation types">
        {[...DESIGNATION_TYPES, "none" as const].map((f) => (
          <button key={f} className="chip" aria-pressed={!off.has(f)} onClick={() => toggle(f)}>
            {f === "none" ? "No designation" : DESIGNATION_TYPE_LABEL[f]}
            <span className="text-dim tabular-nums">{count(f)}</span>
          </button>
        ))}
      </div>

      <p className="eyebrow mt-5 mb-3" role="status">
        {shown.length} of {rows.length} records
      </p>
      <div className="card overflow-x-auto" data-lenis-prevent>
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-line text-dim border-b text-[11px] tracking-wider uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Earth designation</th>
              <th className="px-4 py-3 font-medium">Universe</th>
              <th className="px-4 py-3 font-medium">Designation type</th>
              <th className="px-4 py-3 font-medium">Verification</th>
              <th className="px-4 py-3 font-medium">Source</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ universe: u, designation: d }, i) => (
              <tr key={`${u.id}-${d?.number ?? "none"}-${d?.type ?? ""}-${i}`} className="border-line border-b align-top last:border-0" data-designation-row={d?.type ?? "none"}>
                <td className="px-4 py-3">
                  {d ? (
                    <>
                      <span className={cn("font-mono font-semibold", d.type === "unconfirmed" && "text-dim line-through decoration-1")} style={d.type === "unconfirmed" ? undefined : { color: u.color }}>
                        {d.number}
                      </span>
                      {d.primary && <span className="text-dim ml-2 text-[10px] tracking-wider uppercase">primary</span>}
                    </>
                  ) : (
                    <span className="text-dim text-xs">{NO_DESIGNATION}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Link href={`/universes/${u.id}`} className="link font-medium">
                    {u.name}
                  </Link>
                  <p className="text-dim mt-0.5 text-xs">{CONTINUITY_TYPE_LABEL[u.earth.continuityType]}</p>
                </td>
                <td className="px-4 py-3">
                  {d ? <DesignationBadge type={d.type} /> : <span className="text-dim text-xs">—</span>}
                  <p className="text-muted mt-1.5 max-w-xs text-xs leading-snug">{d ? d.appearsIn : u.earth.note}</p>
                </td>
                <td className="text-muted px-4 py-3 text-xs">
                  {d ? VERIFICATION_LABEL[d.verification] : "Researched: none established"}
                  <p className="text-dim mt-0.5">{d?.date ?? `Checked ${u.earth.lastVerified}`}</p>
                </td>
                <td className="px-4 py-3">
                  {d ? (
                    <div className="flex max-w-[16rem] flex-col gap-1">
                      <SourceLink source={src.get(d.source)} />
                      {d.evidence.map((e) => (
                        <SourceLink key={e} source={src.get(e)} />
                      ))}
                    </div>
                  ) : (
                    <span className="text-dim text-xs">—</span>
                  )}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="text-dim px-4 py-6 text-center text-sm">
                  Nothing matches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
