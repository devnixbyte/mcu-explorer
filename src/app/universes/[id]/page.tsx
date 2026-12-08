import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page, SourceLink } from "@/components/bits";
import { DesignationBadge, DesignationDetail } from "@/components/designation";
import { Poster } from "@/components/poster";
import { getDataset } from "@/lib/data";
import { CONTINUITY_TYPE_LABEL, designationsOf, NO_DESIGNATION } from "@/lib/designations";
import { byRelease, CONFIDENCE_LABEL, formatDate, indexOf, TYPE_LABEL } from "@/lib/derive";
import { LINEAGE_STYLE } from "@/lib/graph";
import { isOfficial } from "@/lib/schema";

export async function generateStaticParams() {
  return (await getDataset()).universes.map((u) => ({ id: u.id }));
}

export async function generateMetadata({ params }: PageProps<"/universes/[id]">): Promise<Metadata> {
  const { id } = await params;
  const u = (await getDataset()).universes.find((x) => x.id === id);
  if (!u) return {};
  return { title: u.earth.primary ? `${u.earth.primary.number} · ${u.name}` : u.name, description: u.description };
}

export default async function UniverseDetailPage({ params }: PageProps<"/universes/[id]">) {
  const { id } = await params;
  const data = await getDataset();
  const u = data.universes.find((x) => x.id === id);
  if (!u) notFound();
  const ix = indexOf(data);
  const src = new Map(data.sources.map((s) => [s.id, s]));
  const projects = data.projects.filter((p) => p.universe === u.id).sort(byRelease);
  const characters = data.characters.filter((c) => c.universe === u.id);
  const first = u.earth.firstAppearance ? ix.project.get(u.earth.firstAppearance) : undefined;
  const designations = designationsOf(u);

  // Universes this one crosses with, from the relationship data.
  const links = new Map<string, { official: number; other: number }>();
  for (const c of data.connections) {
    const a = ix.project.get(c.from)!.universe;
    const b = ix.project.get(c.to)!.universe;
    if (a === b || (a !== u.id && b !== u.id)) continue;
    const other = a === u.id ? b : a;
    const cur = links.get(other) ?? { official: 0, other: 0 };
    if (isOfficial(c)) cur.official++;
    else cur.other++;
    links.set(other, cur);
  }
  // Franchise grouping and documented relationships, both directions.
  const franchise = u.group ? data.universes.find((x) => x.id === u.group) : undefined;
  const members = u.role === "franchise" ? data.universes.filter((x) => x.group === u.id) : [];
  const incoming = data.universes.flatMap((x) => x.lineage.filter((l) => l.universe === u.id).map((l) => ({ from: x, l })));
  const nameOf = (id: string) => data.universes.find((x) => x.id === id)!;
  const linked = [...links].map(([id, n]) => ({ u: data.universes.find((x) => x.id === id)!, ...n })).sort((a, b) => b.official - a.official || b.other - a.other);

  return (
    <Page className="max-w-[1100px]">
      <header className="animate-rise mb-8">
        <p className="eyebrow text-accent mb-2">
          <Link href="/universes" className="hover:underline">
            Universe designation archive
          </Link>{" "}
          · {CONTINUITY_TYPE_LABEL[u.earth.continuityType]}
        </p>
        {u.earth.primary ? (
          <p className="display text-6xl sm:text-7xl" style={{ color: u.color }} data-testid="universe-earth">
            {u.earth.primary.number}
          </p>
        ) : (
          <p className="text-dim text-sm" data-testid="universe-earth">
            {NO_DESIGNATION}
          </p>
        )}
        <h1 className="display mt-1 text-4xl sm:text-5xl">{u.name}</h1>
        <p className="text-muted mt-1 text-sm">{u.tagline}</p>
        {u.earth.primary && <DesignationBadge type={u.earth.primary.type} className="mt-3" />}
        <p className="text-muted mt-4 max-w-2xl leading-relaxed">{u.description}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={`/?universe=${u.id}`} className="chip">
            Show on the Universe map
          </Link>
          <Link href={`/timeline?universe=${u.id}`} className="chip">
            Show on the timeline
          </Link>
          <Link href={`/projects?universe=${u.id}`} className="chip">
            All {projects.length} projects
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card p-5">
          <h2 className="display text-2xl">Earth designations</h2>
          {designations.length === 0 ? (
            <div className="border-line mt-3 rounded-[10px] border bg-black/30 p-3">
              <p className="text-sm font-semibold">{NO_DESIGNATION}</p>
              {u.earth.note && <p className="text-muted mt-1 text-xs leading-relaxed">{u.earth.note}</p>}
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              {u.earth.note && <p className="text-muted text-xs leading-relaxed">{u.earth.note}</p>}
              {designations.map((d, i) => (
                <DesignationDetail
                  key={`${d.number}-${d.type}-${i}`}
                  d={d}
                  primary={d.primary}
                  sourceLink={
                    <div className="flex flex-col gap-1">
                      <SourceLink source={src.get(d.source)} />
                      {d.evidence.map((e) => (
                        <SourceLink key={e} source={src.get(e)} />
                      ))}
                      {d.project && (
                        <Link href={`/projects/${d.project}`} className="link text-xs">
                          Appears in {ix.project.get(d.project)?.title}
                        </Link>
                      )}
                    </div>
                  }
                />
              ))}
              {!u.earth.primary && <p className="text-dim text-xs">No official number has been established; the numbers above are listed only as unconfirmed suggestions.</p>}
            </div>
          )}
          <p className="text-dim mt-3 text-[11px]">Last verified {formatDate(u.earth.lastVerified)}.</p>
        </section>

        <aside className="flex flex-col gap-6">
          {(franchise || members.length > 0 || u.lineage.length > 0 || incoming.length > 0) && (
            <section className="card p-5" data-testid="universe-lineage">
              <h2 className="eyebrow mb-3">Relationships</h2>
              {franchise && (
                <p className="text-sm">
                  Part of the{" "}
                  <Link href={`/universes/${franchise.id}`} className="link">
                    {franchise.name}
                  </Link>{" "}
                  <span className="text-dim">(a franchise grouping, not an Earth)</span>
                </p>
              )}
              {members.length > 0 && (
                <ul className="flex flex-col gap-1.5 text-sm">
                  {members.map((m) => (
                    <li key={m.id} className="flex items-center gap-2">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: m.color }} />
                      <Link href={`/universes/${m.id}`} className="link">
                        {m.earth.primary ? `${m.earth.primary.number} · ` : ""}
                        {m.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {[...u.lineage.map((l) => ({ l, other: nameOf(l.universe), outgoing: true })), ...incoming.map(({ from, l }) => ({ l, other: from, outgoing: false }))].map(
                ({ l, other, outgoing }, i) => (
                  <div key={i} className="border-line mt-3 rounded-[10px] border bg-black/30 p-3 text-xs">
                    <p className="flex items-center gap-2 font-semibold" style={{ color: LINEAGE_STYLE[l.relation].color }}>
                      {LINEAGE_STYLE[l.relation].label}
                      {l.year ? ` · ${l.year}` : ""}
                    </p>
                    <p className="text-fg mt-1">
                      {outgoing ? "From " : "To "}
                      <Link href={`/universes/${other.id}`} className="link">
                        {other.name}
                      </Link>
                      {l.at && (
                        <>
                          {" "}
                          at{" "}
                          <Link href={`/projects/${l.at}`} className="link">
                            {ix.project.get(l.at)?.title}
                          </Link>
                        </>
                      )}
                    </p>
                    <p className="text-muted mt-1 leading-relaxed">{l.note}</p>
                    <p className="text-dim mt-1">{CONFIDENCE_LABEL[l.confidence]}</p>
                    <div className="mt-1 flex flex-col gap-0.5">
                      <SourceLink source={src.get(l.source)} />
                      {l.evidence.map((e) => (
                        <SourceLink key={e} source={src.get(e)} />
                      ))}
                    </div>
                  </div>
                ),
              )}
            </section>
          )}
          <section className="card p-5">
            <h2 className="eyebrow mb-3">Record</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-dim">First appearance</dt>
              <dd>
                {first ? (
                  <Link href={`/projects/${first.id}`} className="link">
                    {first.title}
                  </Link>
                ) : (
                  "—"
                )}
                {first?.release && <span className="text-dim"> · {first.release.slice(0, 4)}</span>}
              </dd>
              <dt className="text-dim">Projects</dt>
              <dd>{projects.length}</dd>
              <dt className="text-dim">Characters</dt>
              <dd>{characters.length}</dd>
              <dt className="text-dim">Continuity</dt>
              <dd>{CONTINUITY_TYPE_LABEL[u.earth.continuityType]}</dd>
            </dl>
          </section>
          {linked.length > 0 && (
            <section className="card p-5">
              <h2 className="eyebrow mb-3">Crosses over with</h2>
              <ul className="flex flex-col gap-2 text-sm">
                {linked.map(({ u: o, official, other }) => (
                  <li key={o.id} className="flex items-center justify-between gap-2">
                    <Link href={`/universes/${o.id}`} className="hit-44 flex min-w-0 items-center gap-2 hover:underline">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: o.color }} />
                      <span className="truncate">
                        {o.earth.primary && <span className="text-dim mr-1.5 font-mono text-xs">{o.earth.primary.number}</span>}
                        {o.name}
                      </span>
                    </Link>
                    <span className="text-dim shrink-0 text-xs tabular-nums">
                      {official} official{other ? ` · ${other} other` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      <section className="mt-8">
        <h2 className="display mb-4 text-2xl">Projects in this universe</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className="group">
              <Poster project={p} color={u.color} className="text-[10px] transition-transform group-hover:-translate-y-0.5" sizes="180px" />
              <p className="mt-2 text-sm leading-snug font-semibold">{p.title}</p>
              <p className="text-dim text-xs">
                {TYPE_LABEL[p.type]} · {p.release?.slice(0, 4) ?? "TBA"}
              </p>
            </Link>
          ))}
        </div>
        {characters.length > 0 && (
          <>
            <h2 className="display mt-8 mb-3 text-2xl">Characters</h2>
            <div className="flex flex-wrap gap-1.5">
              {characters.map((c) => (
                <Link key={c.id} href={`/characters/${c.id}`} className="chip">
                  {c.name}
                </Link>
              ))}
            </div>
          </>
        )}
        <Link href={`/?universe=${u.id}`} className="bg-accent hover:bg-accent-strong mt-8 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white">
          Explore it on the Universe map <ArrowRight className="size-4" />
        </Link>
      </section>
    </Page>
  );
}
