import { BadgeCheck, CircleHelp, ExternalLink, MessageCircleQuestion } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CanonBadge, Page, PageHeader, SourceLink, StatusBadge } from "@/components/bits";
import { Countdown } from "@/components/countdown";
import { Poster } from "@/components/poster";
import { UpcomingWidgetSetting } from "@/components/upcoming-widget";
import { getDataset } from "@/lib/data";
import { formatDate, indexOf, relations, STATUS_LABEL, TYPE_LABEL } from "@/lib/derive";
import { isOfficial, isOut, type Project, type ProjectStatus, type UpcomingEntry } from "@/lib/schema";
import { upcomingReleases } from "@/lib/upcoming-releases";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Upcoming" };

type Group = "confirmed" | "window" | "undated" | "stopped";
const GROUPS: { id: Group; title: string; hint: string }[] = [
  { id: "confirmed", title: "Confirmed release dates", hint: "An exact date has been announced." },
  { id: "window", title: "Release window only", hint: "A year, month or season is expected, but no exact date." },
  { id: "undated", title: "Release date not announced", hint: "Officially announced or in development, with no date." },
  {
    id: "stopped",
    title: "Cancelled and delayed",
    hint: "Projects that will not go ahead, or whose announced date was withdrawn.",
  },
];

/** Production stages in order; a project's stage lights up the steps it has reached. */
const STAGES: ProjectStatus[] = ["in-development", "in-production", "post-production", "upcoming"];
const STAGE_LABEL = ["Development", "Production", "Post-production", "Awaiting release"];

function groupOf(p: Project, u: UpcomingEntry): Group {
  if (p.status === "cancelled" || p.status === "delayed") return "stopped";
  if (u.dateStatus === "confirmed" && p.release) return "confirmed";
  if (u.dateStatus === "window") return "window";
  return "undated";
}

function Progress({ status }: { status: ProjectStatus }) {
  const reached = status === "upcoming" ? 3 : STAGES.indexOf(status);
  if (reached < 0) return null;
  return (
    <ol className="mt-3 grid max-w-md grid-cols-4 gap-1" aria-label={`Production progress: ${STATUS_LABEL[status]}`}>
      {STAGE_LABEL.map((label, i) => (
        <li key={label}>
          <span className={cn("block h-1 rounded-full", i <= reached ? "bg-accent" : "bg-surface-2")} />
          <span className={cn("mt-1 block text-[10px]", i <= reached ? "text-fg" : "text-dim")}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function UpcomingPage() {
  const data = await getDataset();
  const ix = indexOf(data);
  const uni = new Map(data.universes.map((u) => [u.id, u]));
  const src = new Map(data.sources.map((s) => [s.id, s]));
  // Same list as the Universe map countdown, so both count down to the same moment.
  const releaseTimes = new Map(upcomingReleases(data).map((r) => [r.id, r.time]));
  const items = data.upcoming
    .map((u) => ({ u, p: ix.project.get(u.project)! }))
    .filter(({ p }) => !isOut(p))
    .sort(
      (a, b) =>
        (a.p.release ?? a.u.windowDate ?? "9999").localeCompare(b.p.release ?? b.u.windowDate ?? "9999") ||
        a.p.title.localeCompare(b.p.title),
    );

  return (
    <Page>
      <PageHeader eyebrow="The road ahead" title="Upcoming">
        Every announced Marvel project that has not been released yet, and how sure anyone can be about it. Confirmed
        facts, press reports and rumours are kept in separate boxes. Last verified{" "}
        {formatDate(data.lastVerified.upcoming)}.
      </PageHeader>

      <div className="mb-4">
        <UpcomingWidgetSetting />
      </div>

      <div className="mb-8 flex flex-wrap gap-x-6 gap-y-2 text-xs">
        <span className="inline-flex items-center gap-1.5 text-emerald-400">
          <BadgeCheck className="size-4" /> Confirmed by the studio or an official listing
        </span>
        <span className="inline-flex items-center gap-1.5 text-amber-300">
          <CircleHelp className="size-4" /> Reported by the press, not confirmed
        </span>
        <span className="inline-flex items-center gap-1.5 text-fuchsia-300">
          <MessageCircleQuestion className="size-4" /> Rumour or speculation
        </span>
      </div>

      <nav aria-label="Sections" className="mb-10 flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="chip">
            {g.title} · {items.filter(({ p, u }) => groupOf(p, u) === g.id).length}
          </a>
        ))}
      </nav>

      {GROUPS.map((g) => {
        const group = items.filter(({ p, u }) => groupOf(p, u) === g.id);
        if (!group.length) return null;
        return (
          <section key={g.id} id={g.id} className="mb-12 scroll-mt-20">
            <h2 className="display text-3xl">{g.title}</h2>
            <p className="text-dim mt-1 mb-5 text-sm">{g.hint}</p>
            <div className="flex flex-col gap-5">
              {group.map(({ p, u }) => {
                const links = relations(data, p.id);
                const expected = [...links.before, ...links.related.filter((l) => l.connection.to === p.id)];
                const creators: [string, string[]][] = [
                  ["Director", p.directors],
                  ["Writers", p.writers],
                  ["Showrunner", p.showrunners],
                ];
                return (
                  <article key={p.id} className="card grid gap-5 p-5 md:grid-cols-[150px_1fr]">
                    <Link href={`/projects/${p.id}`} className="mx-auto w-32 md:w-full" tabIndex={-1} aria-hidden>
                      <Poster project={p} color={uni.get(p.universe)!.color} className="text-[10px]" sizes="150px" />
                    </Link>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="eyebrow">{TYPE_LABEL[p.type]}</span>
                        <StatusBadge status={p.status} />
                        <CanonBadge canon={data.canon[p.id]} short />
                      </div>
                      <h3 className="display mt-1 text-3xl">
                        <Link href={`/projects/${p.id}`} className="hit-44 hover:text-accent-strong">
                          {p.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-sm">
                        {g.id === "confirmed" && (
                          <span className="text-emerald-400">Confirmed: {formatDate(p.release)}</span>
                        )}
                        {g.id === "window" && (
                          <span className="text-amber-300">Expected: {u.window} · exact date not announced</span>
                        )}
                        {g.id === "undated" && <span className="text-muted">Release date not announced</span>}
                        {g.id === "stopped" && (
                          <span className="text-muted">{p.statusNote ?? STATUS_LABEL[p.status]}</span>
                        )}
                      </p>
                      {g.id === "confirmed" && p.release && (
                        <div className="mt-3">
                          <Countdown date={p.release} time={releaseTimes.get(p.id)} />
                        </div>
                      )}
                      {g.id !== "stopped" && <Progress status={p.status} />}
                      {p.statusNote && g.id !== "stopped" && <p className="text-muted mt-2 text-xs">{p.statusNote}.</p>}
                      {p.dateHistory.length > 0 && (
                        <p className="text-dim mt-1 text-xs">
                          Previously dated:{" "}
                          {p.dateHistory.map((d) => (d.date ? formatDate(d.date) : "undated")).join(", then ")}
                        </p>
                      )}
                      <p className="text-muted mt-3 text-sm leading-relaxed">{p.synopsis}</p>

                      <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="text-dim inline">Universe: </dt>
                          <dd className="inline">{uni.get(p.universe)!.name}</dd>
                        </div>
                        <div>
                          <dt className="text-dim inline">Phase: </dt>
                          <dd className="inline">{p.phase ? `Phase ${p.phase}` : "Not officially assigned"}</dd>
                        </div>
                        {creators
                          .filter(([, names]) => names.length)
                          .map(([label, names]) => (
                            <div key={label}>
                              <dt className="text-dim inline">{label}: </dt>
                              <dd className="inline">{names.join(", ")}</dd>
                            </div>
                          ))}
                        <div className="sm:col-span-2">
                          <dt className="text-dim inline">Production status: </dt>
                          <dd className="inline">{u.production}</dd>
                        </div>
                      </dl>

                      <div className="mt-4 grid gap-3 lg:grid-cols-2">
                        <div className="rounded-[10px] border border-emerald-400/25 bg-emerald-400/5 p-3">
                          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                            <BadgeCheck className="size-4" /> Confirmed cast
                          </p>
                          {u.confirmedCast.length ? (
                            <ul className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                              {u.confirmedCast.map(([actor, role]) => (
                                <li key={actor}>
                                  {actor} <span className="text-dim">· {role}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-muted text-xs">No cast has been officially confirmed.</p>
                          )}
                        </div>
                        <div className="flex flex-col gap-3">
                          {u.reported.length > 0 && (
                            <div className="rounded-[10px] border border-amber-300/25 bg-amber-300/5 p-3">
                              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                                <CircleHelp className="size-4" /> Reported, not confirmed
                              </p>
                              <ul className="text-muted flex flex-col gap-1 text-xs">
                                {u.reported.map((r) => (
                                  <li key={r}>{r}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {u.rumors.length > 0 && (
                            <div className="rounded-[10px] border border-fuchsia-300/25 bg-fuchsia-300/5 p-3">
                              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-fuchsia-300">
                                <MessageCircleQuestion className="size-4" /> Rumour and speculation
                              </p>
                              <ul className="text-muted flex flex-col gap-1 text-xs">
                                {u.rumors.map((r) => (
                                  <li key={r}>{r}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>

                      {expected.length > 0 && (
                        <div className="mt-4">
                          <p className="eyebrow mb-2">Expected connections</p>
                          <ul className="flex flex-col gap-1 text-xs">
                            {expected.map((l) => (
                              <li key={l.project.id + l.connection.type}>
                                <Link href={`/projects/${l.project.id}`} className="link">
                                  {l.project.title}
                                </Link>
                                <span className="text-muted"> — {l.connection.note}</span>
                                {!isOfficial(l.connection) && (
                                  <span
                                    className={
                                      l.connection.confidence === "fan-theory" ? "text-fuchsia-300" : "text-amber-300"
                                    }
                                  >
                                    {" "}
                                    ({l.connection.confidence === "fan-theory" ? "fan theory" : "not confirmed"})
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="border-line mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-3">
                        {u.promo.map((l) => (
                          <a
                            key={l.url}
                            href={l.url}
                            target="_blank"
                            rel="noreferrer"
                            className="link inline-flex items-center gap-1 text-xs"
                          >
                            {l.label} <ExternalLink className="size-3" />
                          </a>
                        ))}
                        {u.sources.map((s) => (
                          <SourceLink key={s} source={src.get(s)} />
                        ))}
                        <span className="text-dim text-[11px]">
                          Last verified {formatDate(u.checked ?? data.lastVerified.upcoming)}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      <section>
        <h2 className="display text-3xl">Also in the pipeline</h2>
        <p className="text-dim mt-1 mb-5 text-sm">
          Reported or loosely announced. There isn&apos;t enough verified detail to give these their own entries.
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.alsoListed.map((a) => (
            <li key={a.title} className="card p-4">
              <p className="text-sm font-semibold">{a.title}</p>
              <p className="text-muted mt-1 text-xs">{a.note}</p>
              <p className="mt-2">
                <SourceLink source={src.get(a.source)} />
              </p>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
