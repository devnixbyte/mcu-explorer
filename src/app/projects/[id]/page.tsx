import { BadgeCheck, CircleSlash, ExternalLink, Network, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CanonBadge, ConfidenceTag, ConnectionTag, Page, SourceLink, StatusBadge } from "@/components/bits";
import { ConnectionMap } from "@/components/connection-map";
import { EarthInline } from "@/components/designation";
import { Poster } from "@/components/poster";
import { SeasonList } from "@/components/season-list";
import { projectArtwork } from "@/lib/artwork";
import { artworkCredit } from "@/lib/artwork-credit";
import { projectStatus, STATUS_COLOR as VSTATUS_COLOR, STATUS_DEFINITION as VSTATUS_DEFINITION, STATUS_LABEL as VSTATUS_LABEL } from "@/lib/verification-status";
import { Spoiler } from "@/components/spoiler";
import { WhereToWatch } from "@/components/where-to-watch";
import { streamingFor, streamingMeta } from "@/lib/streaming/data";
import { getDataset } from "@/lib/data";
import { DESIGNATION_TYPE_LABEL, NO_DESIGNATION, universeLabel } from "@/lib/designations";
import { isOfficial, isOut } from "@/lib/schema";
import {
  arcsOf,
  CONFIDENCE_DEFINITION,
  CONTINUITY_DEFINITION,
  formatDate,
  indexOf,
  seasonsOf,
  seriesProgress,
  STATUS_DEFINITION,
  todayIso,
  introducedIn,
  relations,
  returningIn,
  TIER_LABEL,
  TYPE_LABEL,
  type Linked,
} from "@/lib/derive";

export async function generateStaticParams() {
  return (await getDataset()).projects.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = (await getDataset()).projects.find((x) => x.id === id);
  return p ? { title: p.title, description: p.synopsis } : {};
}

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const data = await getDataset();
  const p = data.projects.find((x) => x.id === id);
  if (!p) notFound();

  const universe = data.universes.find((u) => u.id === p.universe)!;
  const credit = artworkCredit(p.id);
  const factStatus = projectStatus(data, p);
  const backdrop = projectArtwork(p.id)?.backdrop ?? null;
  const canon = data.canon[p.id];
  const rel = relations(data, p.id);
  const introduced = introducedIn(data, p);
  const returning = returningIn(data, p);
  const upcoming = data.upcoming.find((u) => u.project === p.id);
  const q = encodeURIComponent(p.title);
  const today = todayIso();
  const seasons = seasonsOf(data, p.id);
  const progress = seriesProgress(data, p.id, today);
  const arcs = arcsOf(data, p.id);
  const verification = data.verification.projects[p.id];
  const src = (sid: string) => data.sources.find((s) => s.id === sid);
  const seriesCast = (indexOf(data).charactersIn.get(p.id) ?? []).map((c) => ({ id: c.id, name: c.name }));

  const facts: [string, React.ReactNode][] = [
    [
      isOut(p) ? (seasons.length ? "Premiered" : "Released") : "Release",
      p.release ? formatDate(p.release) : (upcoming?.window ?? "Release date not announced"),
    ],
    ...(progress?.finale && p.status === "completed"
      ? [["Finale", formatDate(progress.finale)] as [string, string]]
      : []),
    [
      "Chronological placement",
      <>
        {p.setting}
        {p.chrono !== null && (
          <Link href={`/timeline?focus=${p.id}`} className="link text-muted mt-0.5 block text-xs">
            See it on the timeline
          </Link>
        )}
      </>,
    ],
    ["Format", TYPE_LABEL[p.type]],
    ["Runtime", p.runtime],
    ["Studio", p.studio],
    [
      p.type === "movie" || p.type === "special" ? "Director" : "Creative lead",
      p.directors.join(", ") || "Not announced",
    ],
    ...(p.writers.length ? [["Writers", p.writers.join(", ")] as [string, string]] : []),
    ...(p.showrunners.length ? [["Showrunner", p.showrunners.join(", ")] as [string, string]] : []),
    ["Universe", universeLabel(universe)],
    ["Earth designation", universe.earth.primary ? `${universe.earth.primary.number} (${DESIGNATION_TYPE_LABEL[universe.earth.primary.type].toLowerCase()})` : NO_DESIGNATION],
    ["Phase", p.phase ? `Phase ${p.phase}` : "Outside the numbered phases"],
    ["Importance", TIER_LABEL[p.tier]],
  ];

  const list = (title: string, hint: string, items: Linked[]) => (
    <section key={title} className="card p-5">
      <h3 className="display text-xl">{title}</h3>
      <p className="text-dim mt-1 mb-3 text-xs">{hint}</p>
      {items.length === 0 ? (
        <p className="text-muted text-sm">Nothing recorded.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((l) => (
            <li key={`${l.connection.from}-${l.connection.to}-${l.connection.type}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <Link href={`/projects/${l.project.id}`} className="link text-sm font-medium">
                  {l.project.title}
                </Link>
                <ConnectionTag connection={l.connection} />
              </div>
              <p className="text-muted mt-0.5 text-xs leading-relaxed">{l.connection.note}</p>
              {!isOfficial(l.connection) && <ConfidenceTag confidence={l.connection.confidence} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <Page>
      {backdrop && (
        // Wide official backdrop (only when one exists; a portrait poster is never stretched into this space).
        <div aria-hidden className="relative -mt-4 mb-8 aspect-[21/7] overflow-hidden rounded-[14px] sm:aspect-[21/6]">
          {/* eslint-disable-next-line @next/next/no-img-element -- local, pre-sized backdrop */}
          <img src={backdrop} alt="" className="size-full object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--bg)_0%,transparent_70%)]" />
        </div>
      )}
      <div className="animate-rise grid gap-8 md:grid-cols-[260px_1fr]">
        <div className="mx-auto w-48 md:w-full">
          <Poster project={p} color={universe.color} className="text-[17px]" sizes="260px" priority />
          {credit && (
            <p className="text-dim mt-2 text-center text-[11px] md:text-left" data-testid="artwork-credit">
              {credit.href ? (
                <a href={credit.href} target="_blank" rel="noreferrer" className="hover:text-muted underline-offset-2 hover:underline" title={credit.license}>
                  {credit.label}
                </a>
              ) : (
                credit.label
              )}
            </p>
          )}
        </div>
        <div>
          <p className="eyebrow text-accent">
            {TYPE_LABEL[p.type]} ·{" "}
            <Link href={`/universes/${universe.id}`} className="hover:underline">
              {universe.name}
            </Link>
          </p>
          <div className="mt-1.5">
            <EarthInline universe={universe} />
          </div>
          <h1 className="display mt-2 text-5xl text-balance sm:text-6xl">{p.title}</h1>
          <p className="text-muted mt-4 max-w-2xl text-base leading-relaxed">{p.synopsis}</p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <StatusBadge status={p.status} className="px-3 py-1 text-xs" />
            <CanonBadge canon={canon} />
            {p.imdb !== undefined && (
              <a
                className="chip"
                href={`https://www.imdb.com/find/?q=${q}`}
                target="_blank"
                rel="noreferrer"
                title="Recorded snapshot — open IMDb for the live rating"
              >
                IMDb <strong className="text-fg">{p.imdb.toFixed(1)}</strong>
                <ExternalLink className="size-3" />
              </a>
            )}
            {p.rt !== undefined && (
              <a
                className="chip"
                href={`https://www.rottentomatoes.com/search?search=${q}`}
                target="_blank"
                rel="noreferrer"
                title="Recorded snapshot — open Rotten Tomatoes for the live score"
              >
                Rotten Tomatoes <strong className="text-fg">{p.rt}%</strong>
                <ExternalLink className="size-3" />
              </a>
            )}
            <Link href={`/?focus=${p.id}`} className="chip">
              <Network className="size-3" /> Show on the graph
            </Link>
            {!isOut(p) && (
              <Link href="/upcoming" className="chip">
                Upcoming details
              </Link>
            )}
          </div>
          <p className="text-muted mt-3 text-sm">
            {STATUS_DEFINITION[p.status]}
            {p.statusNote && <span className="text-fg"> {p.statusNote}.</span>}
            {p.dateHistory.length > 0 && (
              <span className="text-dim">
                {" "}
                Previously dated: {p.dateHistory.map((d) => (d.date ? formatDate(d.date) : "undated")).join(", then ")}.
              </span>
            )}
          </p>
          {(p.imdb !== undefined || p.rt !== undefined) && (
            <p className="text-dim mt-2 text-[11px]">
              Ratings are a recorded snapshot and drift over time; follow the links for live figures.
            </p>
          )}

          <dl className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="eyebrow">{k}</dt>
                <dd className="mt-0.5 text-sm">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {arcs.map((a) => (
        <nav
          key={a.storyline.id}
          aria-label={a.storyline.name}
          className="card mt-10 flex flex-wrap items-center justify-between gap-3 px-5 py-4"
        >
          <p className="text-sm">
            <span className="eyebrow block">{a.storyline.name}</span>
            Part {a.index + 1} of {a.count}
          </p>
          <div className="flex flex-wrap gap-2 text-sm">
            {a.prev && (
              <Link className="chip" href={`/projects/${a.prev.id}`}>
                ← {a.prev.title}
              </Link>
            )}
            {a.next && (
              <Link className="chip" href={`/projects/${a.next.id}`}>
                {a.next.title} →
              </Link>
            )}
          </div>
        </nav>
      ))}

      <section className={`card ${arcs.length ? "mt-6" : "mt-10"} grid gap-4 p-5 md:grid-cols-[260px_1fr]`}>
        <div>
          <h2 className="display text-xl">Canon classification</h2>
          <CanonBadge canon={canon} className="mt-2" />
          <p className="text-dim mt-2 text-xs">{CONTINUITY_DEFINITION[canon.continuity]}</p>
          <p className="text-dim mt-1 text-xs">{CONFIDENCE_DEFINITION[canon.confidence]}</p>
        </div>
        <div>
          <p className="text-sm leading-relaxed">{canon.explanation}</p>
          <p className="text-muted mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span>
              Basis:{" "}
              {canon.basis === "official"
                ? "official statement or listing"
                : canon.basis === "on-screen"
                  ? "events shown on screen"
                  : "this site's interpretation"}
            </span>
            {canon.source !== "on-screen" && <SourceLink source={src(canon.source)} />}
            <span className="text-dim">Last verified {formatDate(data.lastVerified.canon)}</span>
          </p>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="display text-xl">Major cast</h2>
          {p.cast.length === 0 ? (
            <p className="text-muted mt-3 text-sm">No cast has been confirmed.</p>
          ) : (
            <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {p.cast.map(([actor, role]) => (
                <li key={actor + role} className="text-sm">
                  {actor}
                  <span className="text-dim block text-xs">{role}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <h2 className="display text-xl">Characters</h2>
          <p className="eyebrow mt-3 mb-2">Introduced here</p>
          <div className="flex flex-wrap gap-1.5">
            {introduced.map((c) => (
              <Link key={c.id} href={`/characters/${c.id}`} className="chip" data-active="true">
                {c.name}
              </Link>
            ))}
            {p.introduces.map((n) => (
              <span key={n} className="chip">
                {n}
              </span>
            ))}
            {introduced.length + p.introduces.length === 0 && (
              <span className="text-muted text-sm">None recorded.</span>
            )}
          </div>
          <p className="eyebrow mt-4 mb-2">Important returning characters</p>
          <div className="flex flex-wrap gap-1.5">
            {returning.map((c) => (
              <Link key={c.id} href={`/characters/${c.id}`} className="chip">
                {c.name}
              </Link>
            ))}
            {returning.length === 0 && <span className="text-muted text-sm">None recorded.</span>}
          </div>
        </section>
      </div>

      {seasons.length > 0 && (
        <section className="card mt-6 p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="display text-2xl">Seasons &amp; episodes</h2>
              <p className="text-muted mt-1 text-sm">
                {progress!.total
                  ? `${progress!.released} of ${progress!.total} episodes released across ${seasons.length} season${seasons.length > 1 ? "s" : ""}.`
                  : "Episode count not announced."}
                {progress!.remaining > 0 && ` ${progress!.remaining} still to come.`}
              </p>
            </div>
            {progress!.completion !== null && (
              <p className="display text-3xl">{Math.round(progress!.completion * 100)}%</p>
            )}
          </div>
          <SeasonList seasons={seasons} today={today} cast={seriesCast} defaultOpen={seasons.at(-1)!.season} />
        </section>
      )}

      <section className="card mt-6 p-5">
        <h2 className="display text-2xl">What connects to this project?</h2>
        <p className="text-dim mt-1 mb-4 text-xs">
          Every related project. Dashed lines are inferred links or fan theories. Select a node to open it.
        </p>
        <ConnectionMap data={data} project={p} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {list("Watch before", "Confirmed story links that lead into this.", rel.before)}
        {list("Continues in", "Where this storyline goes next.", rel.after)}
        {list("References & connections", "Callbacks, shared characters and softer links.", rel.related)}
      </div>

      {p.status === "released" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="card p-5">
            <h2 className="display mb-3 text-xl">Important plot connections</h2>
            {p.plot.length ? (
              <Spoiler label="Major plot revelations">
                <ul className="text-muted flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed">
                  {p.plot.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </Spoiler>
            ) : (
              <p className="text-muted text-sm">None recorded.</p>
            )}
          </section>
          <section className="card p-5">
            <h2 className="display mb-3 text-xl">Post-credits scenes</h2>
            {p.postCredits.length ? (
              <Spoiler label="What happens during and after the credits">
                <ol className="text-muted flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed">
                  {p.postCredits.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
              </Spoiler>
            ) : (
              <p className="text-muted text-sm">None recorded for this title.</p>
            )}
          </section>
        </div>
      )}

      <section className="card mt-6 p-5" aria-labelledby="watch-heading">
        <h2 id="watch-heading" className="display text-2xl">
          Where to watch
        </h2>
        <div className="mt-3">
          <WhereToWatch data={streamingFor(p.id)} meta={streamingMeta()} released={isOut(p)} />
        </div>
      </section>

      <div className="mt-6 flex flex-wrap gap-1.5">
        {p.storylines.map((s) => (
          <Link key={s} href={`/projects?storyline=${s}`} className="chip">
            {data.storylines.find((x) => x.id === s)!.name}
          </Link>
        ))}
      </div>
      <section className="card mt-6 p-5" aria-labelledby="sources-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="sources-heading" className="display text-2xl">
            Sources &amp; verification
          </h2>
          <p className="text-xs" data-testid="verification-status" title={VSTATUS_DEFINITION[factStatus.status]}>
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: VSTATUS_COLOR[factStatus.status] }}>
              <span className="size-1.5 rounded-full" style={{ background: VSTATUS_COLOR[factStatus.status] }} />
              {VSTATUS_LABEL[factStatus.status]}
            </span>
            <span className="text-dim"> · {factStatus.basis}</span>
          </p>
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div>
            <p className="eyebrow mb-2">Sources for this project</p>
            <ul className="flex flex-col gap-1.5">
              {[...new Set([...p.sources, ...(upcoming?.sources ?? []), canon.source])]
                .filter((sid) => sid !== "on-screen" && sid !== "editorial")
                .map((sid) => {
                  const s = src(sid);
                  return s ? (
                    <li key={sid} className="flex flex-wrap items-baseline gap-x-2">
                      <SourceLink source={s} />
                      <span className="eyebrow">{s.kind}</span>
                      {s.checked && <span className="text-dim text-[11px]">checked {formatDate(s.checked)}</span>}
                    </li>
                  ) : null;
                })}
              {p.wikipedia && (
                <li className="flex flex-wrap items-baseline gap-x-2">
                  <a
                    className="link inline-flex items-center gap-1 text-xs"
                    href={verification?.url ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(p.wikipedia)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Wikipedia — {p.wikipedia} <ExternalLink className="size-3" />
                  </a>
                  <span className="eyebrow">reference</span>
                </li>
              )}
            </ul>
          </div>
          <div>
            <p className="eyebrow mb-2">Automated reference check</p>
            {verification && Object.keys(verification.checks).length ? (
              <ul className="flex flex-col gap-1.5 text-sm">
                {Object.entries(verification.checks).map(([field, c]) => (
                  <li key={field} className="flex flex-wrap items-center gap-2">
                    {c.status === "match" ? (
                      <BadgeCheck className="size-4 text-emerald-400" aria-label="Matches" />
                    ) : c.status === "mismatch" ? (
                      <TriangleAlert className="size-4 text-amber-300" aria-label="Differs" />
                    ) : (
                      <CircleSlash className="text-dim size-4" aria-label="Not listed" />
                    )}
                    <span className="capitalize">{field}</span>
                    <span className="text-dim text-xs">
                      {c.status === "match"
                        ? "matches the reference"
                        : c.status === "mismatch"
                          ? `ours ${JSON.stringify(c.ours)}, reference ${JSON.stringify(c.reference)} — flagged for review`
                          : "not listed by the reference"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted text-sm">
                {p.wikipedia
                  ? "The reference article covers several projects or redirects elsewhere, so it can't confirm this project's details."
                  : "No structured reference is available yet; facts rest on the sources listed."}
              </p>
            )}
            <p className="text-dim mt-3 text-[11px]">
              {data.verification.checked
                ? `Last checked ${formatDate(data.verification.checked)}.`
                : "Not yet checked."}{" "}
              Release dates, runtimes, director credits and episode counts are compared with the reference on every
              refresh. Differences are queued for review and never overwrite curated facts.{" "}
              <Link className="link" href="/sources">
                All sources
              </Link>
            </p>
          </div>
        </div>
      </section>
    </Page>
  );
}
