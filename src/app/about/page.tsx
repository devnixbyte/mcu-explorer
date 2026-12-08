import type { Metadata } from "next";
import Link from "next/link";
import { ConfidenceTag, ContinuityBadge, Page, PageHeader, StatusBadge } from "@/components/bits";
import { getDataset, tmdbEnabled, usingDatabase } from "@/lib/data";
import { CONFIDENCE_DEFINITION, CONTINUITY_DEFINITION, formatDate, STATUS_DEFINITION } from "@/lib/derive";
import { CONFIDENCES, CONTINUITIES, isOfficial, PROJECT_STATUSES } from "@/lib/schema";

export const metadata: Metadata = { title: "About" };

export default async function AboutPage() {
  const data = await getDataset();
  const canon = Object.values(data.canon);
  const soft = data.connections.filter((c) => !isOfficial(c)).length;
  const episodes = data.seasons.reduce((n, s) => n + s.episodes.length, 0);

  return (
    <Page className="max-w-[900px]">
      <PageHeader eyebrow="Fan project" title="About this site">
        MCU Explorer is an unofficial fan project made by <strong className="text-fg">devnix</strong>. It is not affiliated with, endorsed by or sponsored by
        Marvel Studios, Marvel Entertainment, The Walt Disney Company, Sony Pictures or 20th Century Studios. All
        titles, characters and related marks belong to their owners.
      </PageHeader>

      <div className="text-muted [&_h2]:text-fg [&_strong]:text-fg flex flex-col gap-6 text-sm leading-relaxed [&_h2]:mb-2 [&_h2]:text-2xl">
        <section className="card p-6">
          <h2 className="display">What&apos;s in the data</h2>
          <p>
            <strong>{data.projects.length}</strong> projects, <strong>{data.seasons.length}</strong> seasons with{" "}
            <strong>{episodes}</strong> episodes, <strong>{data.characters.length}</strong> characters and{" "}
            <strong>{data.connections.length}</strong> relationships, of which <strong>{soft}</strong> are inferred or
            fan theories. Research cut-off: 14 November 2026. Canon classifications were last verified on{" "}
            {formatDate(data.lastVerified.canon)}; the last automated refresh ran{" "}
            {data.syncState.lastRun ? formatDate(data.syncState.lastRun.slice(0, 10)) : "never"}.
          </p>
          <p className="mt-2">
            Data source for this deployment:{" "}
            <strong>{usingDatabase() ? "PostgreSQL" : "JSON files in the repository"}</strong>. Artwork:{" "}
            <strong>{tmdbEnabled() ? "TMDB, with Wikipedia as fallback" : "Wikipedia lead images"}</strong>. Every
            change is recorded on the{" "}
            <Link className="link" href="/updates">
              Updates
            </Link>{" "}
            page, and the evidence behind every classification is on{" "}
            <Link className="link" href="/sources">
              Sources
            </Link>
            .
          </p>
        </section>

        <section className="card p-6">
          <h2 className="display">Where the facts come from</h2>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            <li>
              Marvel.com, The Walt Disney Company, Disney+ and official Marvel Studios announcements and trailers.
            </li>
            <li>Sony Pictures for Sony productions.</li>
            <li>Variety, Deadline, The Hollywood Reporter, Entertainment Weekly and other established outlets.</li>
            <li>Wikipedia, read through its API, as a structured reference for episode lists, dates and credits.</li>
          </ol>
          <p className="mt-3">
            Marvel.com refuses automated readers, so official pages are cited by hand rather than checked by the
            refresh. Secondary sources are used to discover changes; a claim is only marked official when an official
            source or plain on-screen evidence supports it.
          </p>
        </section>

        <section className="card p-6">
          <h2 className="display">Release status</h2>
          <ul className="flex flex-col gap-2">
            {PROJECT_STATUSES.map((s) => (
              <li key={s} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <StatusBadge status={s} />
                <span className="flex-1">{STATUS_DEFINITION[s]}</span>
                <span className="text-dim font-mono text-xs">{data.projects.filter((p) => p.status === s).length}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3">
            A series is only marked completed once every announced episode has aired, never just because it premiered.
          </p>
        </section>

        <section className="card p-6">
          <h2 className="display">How canon is decided</h2>
          <p>
            Each project has a universe (where it is set) and, separately, a canon classification (which continuity it
            belongs to) with a confidence level. Neither is assumed from who made it or who stars in it. Each comes with
            a written reason and a source.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {CONTINUITIES.map((c) => (
              <li key={c} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <ContinuityBadge continuity={c} />
                <span className="flex-1">{CONTINUITY_DEFINITION[c]}</span>
                <span className="text-dim font-mono text-xs">{canon.filter((x) => x.continuity === c).length}</span>
              </li>
            ))}
          </ul>
          <h3 className="text-fg mt-5 mb-2 font-semibold">Confidence</h3>
          <ul className="flex flex-col gap-2">
            {CONFIDENCES.map((c) => (
              <li key={c} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <ConfidenceTag confidence={c} className="w-40" />
                <span className="flex-1">{CONFIDENCE_DEFINITION[c]}</span>
                <span className="text-dim font-mono text-xs">
                  {canon.filter((x) => x.confidence === c).length} projects ·{" "}
                  {data.connections.filter((x) => x.confidence === c).length} links
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3">
            Watch orders and the Watch Guide only follow officially confirmed or officially connected relationships. Fan
            theories are shown, always labelled, and never used to build a viewing order.
          </p>
        </section>

        <section className="card p-6">
          <h2 className="display">Known limits</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              IMDb and Rotten Tomatoes figures are recorded snapshots, not live values, and are omitted where unsure.
            </li>
            <li>In-universe dates after Phase 4 are approximate; Marvel&apos;s official timeline book stops there.</li>
            <li>
              Characters per episode are not catalogued yet; episode lists show each series&apos; known characters
              instead.
            </li>
            <li>Character appearances list significant roles, not every cameo or archive clip.</li>
            <li>Documentaries and web series are not included.</li>
            <li>
              Open questions the research could not settle are listed in the review queue on the{" "}
              <Link className="link" href="/updates#review">
                Updates
              </Link>{" "}
              page.
            </li>
          </ul>
        </section>

        <section className="card p-6">
          <h2 className="display">How the graph is built</h2>
          <p>
            Positions come from D3&apos;s force simulation in two passes. Each universe is first packed into its own
            circle, then the circles are arranged around the Sacred Timeline and pulled together by the connections
            between them. Cytoscape.js draws the result on canvas and handles the interaction: it copes comfortably with
            this many nodes and supports poster images, shaped frames, highlighting and animated edges. React Flow,
            which renders each node as a DOM element, and Sigma.js, which suits much larger plain graphs, were
            considered and set aside.
          </p>
        </section>

        <section className="card p-6">
          <h2 className="display">Artwork</h2>
          <p>
            Posters and actor photographs are the lead images of each title&apos;s or actor&apos;s English Wikipedia
            article, downloaded and resized by <code>pnpm artwork</code>, or come from TMDB when a key is configured.
            Posters remain the property of their studios. Character entries show the actor, not official character art.
            This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </section>
      </div>
    </Page>
  );
}
