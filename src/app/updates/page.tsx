import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader, StatusBadge } from "@/components/bits";
import { HistoryLog } from "@/components/history-log";
import { getDataset } from "@/lib/data";
import { formatDate, indexOf, todayIso, TYPE_LABEL } from "@/lib/derive";
import { isOut } from "@/lib/schema";
import { seasonState } from "@/lib/sync/season";

export const metadata: Metadata = { title: "Updates & changes" };

const daysBefore = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
};

function Section({
  id,
  title,
  hint,
  children,
}: {
  id?: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="card scroll-mt-20 p-5">
      <h2 className="display text-2xl">{title}</h2>
      {hint && <p className="text-dim mt-1 mb-4 text-xs">{hint}</p>}
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-muted text-sm">{children}</p>;

export default async function UpdatesPage() {
  const data = await getDataset();
  const ix = indexOf(data);
  const today = todayIso();
  const recent = daysBefore(today, 120);
  // The newest change to the data: an automatic refresh or a logged research update, whichever is later.
  const lastUpdated = [data.syncState.lastRun, ...data.history.map((h) => h.at)]
    .filter((d): d is string => !!d)
    .sort()
    .at(-1)!
    .slice(0, 10);

  const released = data.projects
    .filter((p) => isOut(p) && p.release && p.release >= recent && p.release <= today)
    .sort((a, b) => b.release!.localeCompare(a.release!));
  const completedSeasons = data.seasons
    .map((season) => ({ season, st: seasonState(season, today), p: ix.project.get(season.project)! }))
    .filter(({ st }) => st.state === "completed" && st.finale && st.finale >= recent)
    .sort((a, b) => b.st.finale!.localeCompare(a.st.finale!));
  const airing = data.seasons
    .map((season) => ({ season, st: seasonState(season, today), p: ix.project.get(season.project)! }))
    .filter(({ st }) => st.state === "ongoing");
  const added = data.history
    .filter((h) => h.entity === "project" && h.kind === "added" && ix.project.has(h.ref))
    .reverse();
  const dateChanges = [...data.history.filter((h) => ["release", "window"].includes(h.field ?? "")).reverse()];
  const moved = data.projects.filter((p) => p.dateHistory.length);
  const newLinks = data.history.filter((h) => h.entity === "connection" && h.kind === "added").reverse();
  const stopped = data.projects.filter((p) => p.status === "cancelled" || p.status === "delayed");
  const cancelledSeasons = data.seasons.filter((x) => x.nextSeason?.status === "cancelled");
  const { conflicts, candidates, unverified, dismissed } = data.review;

  return (
    <Page className="max-w-[1100px]">
      <PageHeader eyebrow="Changelog" title="Updates & changes">
        What has been released, announced, completed, moved or cancelled, and every change made to this database, with
        the evidence behind it.
      </PageHeader>
      <p className="text-muted -mt-4 mb-8 flex items-center gap-2 text-sm" data-testid="last-updated">
        <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgb(52_211_153/0.7)]" aria-hidden />
        Last updated <time dateTime={lastUpdated} className="text-fg font-semibold">{formatDate(lastUpdated)}</time>
        <span className="text-dim">· {data.history.length.toLocaleString("en-GB")} changes recorded</span>
      </p>

      <div className="flex flex-col gap-6">

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Recently released" hint="Released in the last 120 days.">
            {released.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {released.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                    <Link className="link" href={`/projects/${p.id}`}>
                      {p.title}
                    </Link>
                    <span className="text-dim text-xs">
                      {TYPE_LABEL[p.type]} · {formatDate(p.release)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing in the last 120 days.</Empty>
            )}
            {airing.length > 0 && (
              <p className="text-muted mt-3 text-xs">
                Airing now:{" "}
                {airing
                  .map(({ p, st, season }) => `${p.title} S${season.season} (${st.released}/${st.total})`)
                  .join(", ")}
              </p>
            )}
          </Section>

          <Section title="Newly completed seasons" hint="Finales in the last 120 days.">
            {completedSeasons.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {completedSeasons.map(({ p, st, season }) => (
                  <li key={`${p.id}${season.season}`} className="flex flex-wrap items-center justify-between gap-2">
                    <Link className="link" href={`/projects/${p.id}`}>
                      {p.title} — season {season.season}
                    </Link>
                    <span className="text-dim text-xs">
                      {st.released} episodes · finale {formatDate(st.finale)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No season finished in the last 120 days.</Empty>
            )}
          </Section>

          <Section title="Newly added and announced" hint="Projects added to this database, newest first.">
            {added.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {added.slice(0, 25).map((h) => {
                  const p = ix.project.get(h.ref)!;
                  return (
                    <li key={h.id} className="flex flex-wrap items-center justify-between gap-2">
                      <Link className="link" href={`/projects/${p.id}`}>
                        {p.title}
                      </Link>
                      <span className="flex items-center gap-2">
                        <StatusBadge status={p.status} />
                        <span className="text-dim text-xs">{h.at.slice(0, 10)}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty>No projects added yet.</Empty>
            )}
          </Section>

          <Section
            title="Release-date changes"
            hint="Corrections and moves recorded by audits and refreshes, plus earlier announced dates."
          >
            {dateChanges.length || moved.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {dateChanges.map((h) => (
                  <li key={h.id}>
                    <Link className="link" href={`/projects/${h.ref}`}>
                      {ix.project.get(h.ref)?.title ?? h.ref}
                    </Link>
                    <span className="text-muted text-xs">
                      {" "}
                      {String(h.previous ?? "—")} → {String(h.next ?? "—")} ({h.at.slice(0, 10)})
                    </span>
                  </li>
                ))}
                {moved.map((p) => (
                  <li key={p.id}>
                    <Link className="link" href={`/projects/${p.id}`}>
                      {p.title}
                    </Link>
                    <span className="text-muted text-xs">
                      {" "}
                      {p.dateHistory.map((d) => (d.date ? formatDate(d.date) : "undated")).join(" → ")} →{" "}
                      {p.release ? formatDate(p.release) : "undated"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No date changes recorded.</Empty>
            )}
          </Section>

          <Section title="New relationships" hint="Connections added, with their evidence.">
            {newLinks.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {newLinks.slice(0, 20).map((h) => {
                  const [from, to] = h.ref.split(">");
                  return (
                    <li key={h.id}>
                      <Link className="link" href={`/projects/${from}`}>
                        {ix.project.get(from)?.title}
                      </Link>{" "}
                      →{" "}
                      <Link className="link" href={`/projects/${to}`}>
                        {ix.project.get(to)?.title}
                      </Link>
                      <span className="text-muted block text-xs">{String(h.next)}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty>None recorded.</Empty>
            )}
          </Section>

          <Section title="Cancelled and delayed">
            <ul className="flex flex-col gap-2 text-sm">
              {stopped.map((p) => (
                <li key={p.id}>
                  <span className="flex flex-wrap items-center gap-2">
                    <Link className="link" href={`/projects/${p.id}`}>
                      {p.title}
                    </Link>
                    <StatusBadge status={p.status} />
                  </span>
                  {p.statusNote && <span className="text-muted block text-xs">{p.statusNote}</span>}
                </li>
              ))}
              {cancelledSeasons.map((x) => (
                <li key={`${x.project}${x.season}`}>
                  <Link className="link" href={`/projects/${x.project}`}>
                    {ix.project.get(x.project)!.title} — season {x.season + 1}
                  </Link>
                  <span className="text-muted block text-xs">{x.nextSeason!.note}</span>
                </li>
              ))}
              {!stopped.length && !cancelledSeasons.length && <Empty>Nothing cancelled or delayed.</Empty>}
            </ul>
          </Section>
        </div>

        <Section
          id="review"
          title="Review queue"
          hint="Things the refresh would not decide on its own. Nothing here is shown on the site as fact."
        >
          {/* min-w-0 and anywhere-wrapping: review items can quote long URLs (streaming links). */}
          <div className="grid gap-6 [overflow-wrap:anywhere] lg:grid-cols-2 [&>div]:min-w-0">
            <div>
              <p className="eyebrow mb-2">Conflicts with the reference · {conflicts.length}</p>
              {conflicts.length ? (
                <ul className="flex flex-col gap-2 text-sm">
                  {conflicts.map((c) => (
                    <li key={c.id}>
                      <strong>{c.ref}</strong> · {c.field}: ours {JSON.stringify(c.current)}, reference{" "}
                      {JSON.stringify(c.proposed)}
                      <span className="text-muted block text-xs">{c.note}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>No open conflicts. Every checked fact matches the reference.</Empty>
              )}
              <p className="eyebrow mt-5 mb-2">Claims that need manual verification · {unverified.length}</p>
              <ul className="flex flex-col gap-2 text-sm">
                {unverified.map((u) => (
                  <li key={u.ref + u.claim}>
                    <strong>{ix.project.get(u.ref)?.title ?? u.ref}</strong> · {u.claim}
                    <span className="text-muted block text-xs">{u.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="eyebrow mb-2">Titles the reference lists that we don&apos;t · {candidates.length}</p>
              {candidates.length ? (
                <ul className="flex flex-col gap-2 text-sm">
                  {candidates.map((c) => (
                    <li key={c.page}>
                      <a
                        className="link"
                        href={`https://en.wikipedia.org/wiki/${encodeURIComponent(c.page.replace(/ /g, "_"))}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {c.title}
                      </a>
                      <span className="text-dim text-xs"> · detected {formatDate(c.detected)}</span>
                      <span className="text-muted block text-xs">{c.note}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>No new titles detected.</Empty>
              )}
              {dismissed.length > 0 && (
                <p className="text-dim mt-4 text-xs">
                  Dismissed as out of scope: {dismissed.map((d) => d.page).join(", ")}.
                </p>
              )}
            </div>
          </div>
        </Section>

        <Section
          title="Update history"
          hint="Every change, newest first: what changed, the previous and new value, and the source."
        >
          <HistoryLog
            entries={data.history}
            sources={data.sources.map(({ id, label, url }) => ({ id, label, url }))}
            projectIds={data.projects.map((p) => p.id)}
          />
        </Section>
      </div>
    </Page>
  );
}
