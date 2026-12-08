import type { Metadata } from "next";
import { Page, PageHeader, SourceLink } from "@/components/bits";
import { ProjectEvidence, RelationshipEvidence } from "@/components/evidence-tables";
import { getDataset } from "@/lib/data";
import { formatDate } from "@/lib/derive";
import { designationsOf } from "@/lib/designations";
import { isOfficial } from "@/lib/schema";
import {
  connectionStatus,
  designationStatus,
  projectStatus,
  STATUS_COLOR,
  STATUS_DEFINITION,
  STATUS_LABEL,
  tally,
  VERIFICATION_STATUSES,
} from "@/lib/verification-status";

export const metadata: Metadata = { title: "Sources & canon verification" };

export default async function SourcesPage() {
  const data = await getDataset();
  const canon = Object.values(data.canon);
  const officialCanon = canon.filter((c) => c.basis !== "interpretation").length;
  const officialLinks = data.connections.filter(isOfficial).length;
  const checks = Object.values(data.verification.projects).flatMap((p) => Object.values(p.checks));
  const matches = checks.filter((c) => c.status === "match").length;
  const mismatches = checks.filter((c) => c.status === "mismatch").length;
  const kinds = ["official", "on-screen", "press", "reference", "interpretation"] as const;
  const scale: [string, Record<string, number>][] = [
    ["Project facts", tally(data.projects, (p) => projectStatus(data, p).status)],
    ["Relationships", tally(data.connections, connectionStatus)],
    ["Earth designations", tally(data.universes.flatMap((u) => designationsOf(u)), (d) => designationStatus(d.verification))],
  ];

  const stats: [string, string, string][] = [
    [
      `${officialCanon} / ${canon.length}`,
      "classifications",
      "rest on an official statement or on-screen evidence; the rest are this site's inference",
    ],
    [
      `${officialLinks} / ${data.connections.length}`,
      "relationships",
      "are officially confirmed or officially connected",
    ],
    [
      `${matches}`,
      "facts matched",
      `against the reference on the last check${mismatches ? `, ${mismatches} flagged` : ", none flagged"}`,
    ],
    [`${data.sources.length}`, "sources", "on record, each with the date it was last checked"],
  ];

  return (
    <Page className="max-w-[1200px]">
      <PageHeader eyebrow="Evidence" title="Sources & canon verification">
        The evidence behind every classification and relationship, kept apart from inference. Canon last verified{" "}
        {formatDate(data.lastVerified.canon)}; reference checks last run{" "}
        {data.verification.checked ? formatDate(data.verification.checked) : "never"}.
      </PageHeader>

      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([n, label, hint]) => (
          <div key={label} className="card p-4">
            <p className="display text-3xl">{n}</p>
            <p className="text-sm font-semibold">{label}</p>
            <p className="text-dim mt-1 text-xs">{hint}</p>
          </div>
        ))}
      </div>

      <section className="card mb-6 overflow-x-auto p-5" aria-labelledby="scale-heading" data-testid="verification-scale">
        <h2 id="scale-heading" className="display text-2xl">
          Verification status
        </h2>
        <p className="text-dim mt-1 mb-4 text-xs">
          One scale for every record, derived from the evidence stored with it. Fan theories are never shown as
          confirmed.
        </p>
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-dim text-left text-[11px]">
              <th className="py-1.5 pr-3 font-normal">Record</th>
              {VERIFICATION_STATUSES.map((st) => (
                <th key={st} className="py-1.5 pr-3 font-normal" title={STATUS_DEFINITION[st]}>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full" style={{ background: STATUS_COLOR[st] }} />
                    {STATUS_LABEL[st]}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scale.map(([label, counts]) => (
              <tr key={label} className="border-line border-t">
                <td className="py-2 pr-3 font-medium">{label}</td>
                {VERIFICATION_STATUSES.map((st) => (
                  <td key={st} className={counts[st] ? "py-2 pr-3 font-mono" : "text-dim py-2 pr-3 font-mono"}>
                    {counts[st]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="text-dim mt-4 grid gap-x-6 gap-y-1 text-[11px] sm:grid-cols-2">
          {VERIFICATION_STATUSES.map((st) => (
            <div key={st}>
              <dt className="text-muted inline font-medium">{STATUS_LABEL[st]}: </dt>
              <dd className="inline">{STATUS_DEFINITION[st]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="flex flex-col gap-6">
        <section className="card p-5">
          <h2 className="display text-2xl">Projects</h2>
          <p className="text-dim mt-1 mb-4 text-xs">
            Classification, the evidence for it, and the automated reference check of the release date, runtime,
            director credit and episode count. ✓ matches · ⚠ differs (queued for review) · ⊘ not listed by the reference
            · — no structured reference.
          </p>
          <ProjectEvidence
            rows={data.projects.map((p) => ({ id: p.id, title: p.title, status: p.status, canon: data.canon[p.id] }))}
            sources={data.sources.map(({ id, label, url }) => ({ id, label, url }))}
            verification={data.verification}
          />
        </section>

        <section className="card p-5">
          <h2 className="display text-2xl">Relationships</h2>
          <p className="text-dim mt-1 mb-4 text-xs">
            Every connection with its confidence and supporting evidence. Only officially confirmed or connected links
            are used to build watch orders.
          </p>
          <RelationshipEvidence
            connections={data.connections}
            titles={Object.fromEntries(data.projects.map((p) => [p.id, p.title]))}
            sources={data.sources.map(({ id, label, url }) => ({ id, label, url }))}
          />
        </section>

        <section className="card p-5">
          <h2 className="display text-2xl">Source registry</h2>
          <p className="text-dim mt-1 mb-4 text-xs">
            Grouped by type. Official pages are cited by hand: marvel.com does not allow automated reading.
          </p>
          <div className="grid gap-6 lg:grid-cols-2">
            {kinds.map((k) => {
              const list = data.sources.filter((s) => s.kind === k);
              if (!list.length) return null;
              return (
                <div key={k}>
                  <p className="eyebrow mb-2">
                    {k} · {list.length}
                  </p>
                  <ul className="flex flex-col gap-1.5">
                    {list.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-baseline gap-x-2">
                        <SourceLink source={s} />
                        <span className="text-dim text-[11px]">
                          {[
                            s.publisher,
                            s.published && `published ${formatDate(s.published)}`,
                            s.checked && `checked ${formatDate(s.checked)}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Page>
  );
}
