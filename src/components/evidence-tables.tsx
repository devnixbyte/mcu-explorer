"use client";

import { BadgeCheck, CircleSlash, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CONFIDENCE_LABEL, CONNECTION_LABEL, CONTINUITY_LABEL } from "@/lib/derive";
import {
  CONFIDENCES,
  CONTINUITIES,
  type Canon,
  type Connection,
  type Source,
  type VerificationFile,
} from "@/lib/schema";
import { ConfidenceTag, ContinuityBadge, StatusBadge } from "./bits";
import type { ProjectStatus } from "@/lib/schema";

interface Row {
  id: string;
  title: string;
  status: ProjectStatus;
  canon: Canon;
}

const Check = ({ v }: { v?: VerificationFile["projects"][string]["checks"][string] }) =>
  !v ? (
    <span className="text-dim">—</span>
  ) : v.status === "match" ? (
    <BadgeCheck className="size-4 text-emerald-400" aria-label="Matches the reference" />
  ) : v.status === "mismatch" ? (
    <TriangleAlert className="size-4 text-amber-300" aria-label={`Differs: reference ${JSON.stringify(v.reference)}`} />
  ) : (
    <CircleSlash className="text-dim size-4" aria-label="Not listed by the reference" />
  );

export function ProjectEvidence({
  rows,
  sources,
  verification,
}: {
  rows: Row[];
  sources: Pick<Source, "id" | "label" | "url">[];
  verification: VerificationFile;
}) {
  const [q, setQ] = useState("");
  const [continuity, setContinuity] = useState("");
  const [confidence, setConfidence] = useState("");
  const src = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);
  const list = rows.filter(
    (r) =>
      (!q || r.title.toLowerCase().includes(q.toLowerCase())) &&
      (!continuity || r.canon.continuity === continuity) &&
      (!confidence || r.canon.confidence === confidence),
  );
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="min-w-48 flex-1">
          <span className="eyebrow mb-1 block">Search</span>
          <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Project title" />
        </label>
        <label>
          <span className="eyebrow mb-1 block">Classification</span>
          <select className="field w-auto" value={continuity} onChange={(e) => setContinuity(e.target.value)}>
            <option value="">All</option>
            {CONTINUITIES.map((c) => (
              <option key={c} value={c}>
                {CONTINUITY_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="eyebrow mb-1 block">Confidence</span>
          <select className="field w-auto" value={confidence} onChange={(e) => setConfidence(e.target.value)}>
            <option value="">All</option>
            {CONFIDENCES.map((c) => (
              <option key={c} value={c}>
                {CONFIDENCE_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="eyebrow mb-2" role="status">
        {list.length} projects
      </p>
      <div className="overflow-x-auto" data-lenis-prevent>
        <table className="w-full min-w-[880px] text-xs">
          <thead>
            <tr className="eyebrow text-left">
              <th className="py-2 font-normal">Project</th>
              <th className="py-2 font-normal">Classification</th>
              <th className="py-2 font-normal">Basis &amp; source</th>
              <th className="px-2 py-2 text-center font-normal" title="Release date">
                Date
              </th>
              <th className="px-2 py-2 text-center font-normal">Runtime</th>
              <th className="px-2 py-2 text-center font-normal">Director</th>
              <th className="px-2 py-2 text-center font-normal">Episodes</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const v = verification.projects[r.id]?.checks;
              const s = src.get(r.canon.source);
              return (
                <tr key={r.id} className="border-line border-t align-top">
                  <td className="py-2 pr-3">
                    <Link className="link font-medium" href={`/projects/${r.id}`}>
                      {r.title}
                    </Link>
                    <span className="mt-1 block">
                      <StatusBadge status={r.status} />
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    <ContinuityBadge continuity={r.canon.continuity} />
                    <span className="mt-1 block">
                      <ConfidenceTag confidence={r.canon.confidence} />
                    </span>
                  </td>
                  <td className="text-muted max-w-72 py-2 pr-3">
                    <span className="text-fg">
                      {r.canon.basis === "official"
                        ? "Official"
                        : r.canon.basis === "on-screen"
                          ? "On screen"
                          : "Inferred by this site"}
                    </span>
                    {" · "}
                    {r.canon.source === "on-screen" ? (
                      "shown in the projects"
                    ) : s ? (
                      <a
                        className="link"
                        href={s.url}
                        target={s.url.startsWith("/") ? undefined : "_blank"}
                        rel="noreferrer"
                      >
                        {s.label}
                      </a>
                    ) : (
                      r.canon.source
                    )}
                    <span className="mt-1 block">{r.canon.explanation}</span>
                  </td>
                  {(["release", "runtime", "directors", "episodes"] as const).map((k) => (
                    <td key={k} className="py-2 text-center">
                      <span className="inline-flex justify-center">
                        <Check v={v?.[k]} />
                      </span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RelationshipEvidence({
  connections,
  titles,
  sources,
}: {
  connections: Connection[];
  titles: Record<string, string>;
  sources: Pick<Source, "id" | "label" | "url">[];
}) {
  const [confidence, setConfidence] = useState("");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(80);
  const src = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);
  const list = connections.filter(
    (c) =>
      (!confidence || c.confidence === confidence) &&
      (!q || `${titles[c.from]} ${titles[c.to]} ${c.note}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="min-w-48 flex-1">
          <span className="eyebrow mb-1 block">Search</span>
          <input
            className="field"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Project or explanation"
          />
        </label>
        <label>
          <span className="eyebrow mb-1 block">Confidence</span>
          <select className="field w-auto" value={confidence} onChange={(e) => setConfidence(e.target.value)}>
            <option value="">All</option>
            {CONFIDENCES.map((c) => (
              <option key={c} value={c}>
                {CONFIDENCE_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="eyebrow mb-2" role="status">
        {list.length} relationships
      </p>
      <ul className="flex flex-col">
        {list.slice(0, shown).map((c) => {
          const s = src.get(c.source);
          return (
            <li key={`${c.from}>${c.to}>${c.type}`} className="border-line border-t py-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link className="link" href={`/projects/${c.from}`}>
                  {titles[c.from]}
                </Link>
                <span className="text-dim">→</span>
                <Link className="link" href={`/projects/${c.to}`}>
                  {titles[c.to]}
                </Link>
                <span className="text-dim text-xs">· {CONNECTION_LABEL[c.type]}</span>
                <ConfidenceTag confidence={c.confidence} className="ml-auto" />
              </div>
              <p className="text-muted text-xs">
                {c.note}{" "}
                <span className="text-dim">
                  Evidence:{" "}
                  {c.source === "on-screen" ? (
                    "shown on screen"
                  ) : s ? (
                    <a
                      className="link"
                      href={s.url}
                      target={s.url.startsWith("/") ? undefined : "_blank"}
                      rel="noreferrer"
                    >
                      {s.label}
                    </a>
                  ) : (
                    c.source
                  )}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
      {shown < list.length && (
        <button className="chip mt-3" onClick={() => setShown((n) => n + 120)}>
          Show more ({list.length - shown} left)
        </button>
      )}
    </div>
  );
}
