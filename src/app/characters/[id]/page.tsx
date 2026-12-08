import { Network } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CanonBadge, Page } from "@/components/bits";
import { EarthInline } from "@/components/designation";
import { NO_DESIGNATION } from "@/lib/designations";
import { Portrait } from "@/components/poster";
import { Spoiler } from "@/components/spoiler";
import { getDataset } from "@/lib/data";
import { byRelease, firstAppearance, formatDate, indexOf, TYPE_LABEL } from "@/lib/derive";

export async function generateStaticParams() {
  return (await getDataset()).characters.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: PageProps<"/characters/[id]">): Promise<Metadata> {
  const { id } = await params;
  const c = (await getDataset()).characters.find((x) => x.id === id);
  return c ? { title: c.name, description: c.bio } : {};
}

export default async function CharacterPage({ params }: PageProps<"/characters/[id]">) {
  const { id } = await params;
  const data = await getDataset();
  const ix = indexOf(data);
  const c = ix.character.get(id);
  if (!c) notFound();
  const universe = data.universes.find((u) => u.id === c.universe)!;
  const first = firstAppearance(data, c)!;
  const appearances = c.appearances.map((a) => ix.project.get(a)!).sort(byRelease);
  // Crossovers: appearances in a universe other than the character's own.
  const crossovers = appearances.filter((p) => p.universe !== c.universe);
  // Who they share the screen with most, across confirmed appearances.
  const together = new Map<string, number>();
  for (const pid of c.appearances)
    for (const other of ix.charactersIn.get(pid) ?? [])
      if (other.id !== c.id) together.set(other.id, (together.get(other.id) ?? 0) + 1);
  const costars = [...together.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const universeName = (u: string) => data.universes.find((x) => x.id === u)!.name;
  // Versions of this character in other universes: separate records sharing an identity.
  const variants = c.identity ? data.characters.filter((x) => x.identity === c.identity && x.id !== c.id) : [];
  const versionCard = (v: typeof c, self: boolean) => {
    const u = data.universes.find((x) => x.id === v.universe)!;
    const own = v.appearances.filter((a) => ix.project.get(a)!.universe === v.universe).length;
    const cross = v.appearances.length - own;
    return (
      <li key={v.id} className={self ? "border-accent/60 rounded-[10px] border bg-black/30 p-3" : "border-line rounded-[10px] border bg-black/30 p-3"}>
        <p className="font-mono text-xs font-semibold" style={{ color: u.color }}>
          {u.earth.primary?.number ?? NO_DESIGNATION}
        </p>
        {self ? (
          <p className="mt-1 text-sm font-semibold">{v.name} <span className="text-dim font-normal">(this page)</span></p>
        ) : (
          <Link href={`/characters/${v.id}`} className="link mt-1 block text-sm font-semibold">
            {v.name}
          </Link>
        )}
        <p className="text-muted text-xs">Played by {v.actors.join(", ")}</p>
        <p className="text-dim mt-1 text-xs">
          <Link href={`/universes/${u.id}`} className="hover:underline">
            {u.name}
          </Link>{" "}
          · {own} appearance{own === 1 ? "" : "s"} at home{cross ? ` · ${cross} crossover${cross === 1 ? "" : "s"}` : ""}
        </p>
      </li>
    );
  };

  return (
    <Page>
      <div className="animate-rise flex flex-col gap-6 sm:flex-row sm:items-center">
        <Portrait name={c.name} actor={c.actors[0]} color={universe.color} className="w-32 shrink-0 text-[22px]" />
        <div>
          <p className="eyebrow text-accent">
            Character ·{" "}
            <Link href={`/universes/${universe.id}`} className="hover:underline">
              {universe.name}
            </Link>
          </p>
          <div className="mt-1.5">
            <EarthInline universe={universe} />
          </div>
          <h1 className="display mt-2 text-5xl sm:text-6xl">{c.name}</h1>
          {c.alias && <p className="display text-muted mt-1 text-2xl">{c.alias}</p>}
          <p className="text-muted mt-3 max-w-2xl text-sm leading-relaxed">{c.bio}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/?character=${c.id}`}
              className="bg-accent hover:bg-accent-strong inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white"
            >
              <Network className="size-4" /> Highlight on the graph
            </Link>
            <Link href={`/timeline?mode=character&character=${c.id}`} className="chip">
              Watch order for this character
            </Link>
          </div>
        </div>
      </div>

      <dl className="mt-10 grid gap-6 sm:grid-cols-3">
        <div className="card p-5">
          <dt className="eyebrow">Played by</dt>
          <dd className="mt-1 text-sm">{c.actors.join(", ")}</dd>
        </div>
        <div className="card p-5">
          <dt className="eyebrow">First appearance</dt>
          <dd className="mt-1 text-sm">
            <Link className="link" href={`/projects/${first.id}`}>
              {first.title}
            </Link>{" "}
            <span className="text-dim">({first.release?.slice(0, 4)})</span>
          </dd>
        </div>
        <div className="card p-5">
          <dt className="eyebrow mb-2">Current known status</dt>
          <dd>
            <Spoiler label="This may reveal the character's fate">
              <p className="text-sm">{c.status}</p>
            </Spoiler>
          </dd>
        </div>
      </dl>

      {variants.length > 0 && (
        <section className="card mt-6 p-5" data-testid="character-variants">
          <h2 className="display text-2xl">Other versions · {variants.length}</h2>
          <p className="text-dim mt-1 text-xs">
            Separate characters in separate universes, each with their own appearances; they are not one character played by
            different actors.
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {versionCard(c, true)}
            {variants.map((v) => versionCard(v, false))}
          </ul>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="card p-5">
          <h2 className="display text-2xl">Confirmed appearances · {appearances.length}</h2>
          <ol className="mt-4 flex flex-col">
            {appearances.map((p, i) => (
              <li key={p.id} className="relative flex gap-4 pb-4 pl-6">
                <span
                  aria-hidden
                  className="absolute top-1.5 left-0 size-2.5 rounded-full border-2"
                  style={{ borderColor: data.universes.find((u) => u.id === p.universe)!.color }}
                />
                {i < appearances.length - 1 && (
                  <span aria-hidden className="bg-line absolute top-4 bottom-0 left-[4.5px] w-px" />
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/projects/${p.id}`} className="link text-sm font-medium">
                    {p.title}
                  </Link>
                  <p className="text-dim text-xs">
                    {TYPE_LABEL[p.type]} · {formatDate(p.release)}
                    {p.universe !== c.universe && <span className="text-accent"> · Crossover into {universeName(p.universe)}</span>}
                  </p>
                </div>
                <CanonBadge canon={data.canon[p.id]} short className="h-fit" />
              </li>
            ))}
          </ol>
        </section>

        <div className="flex flex-col gap-6">
          <section className="card p-5">
            <h2 className="display text-xl">Upcoming</h2>
            {c.upcoming.length === 0 ? (
              <p className="text-muted mt-2 text-sm">No officially confirmed future appearances.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {c.upcoming.map(([pid, level]) => (
                  <li key={pid} className="flex items-center justify-between gap-3 text-sm">
                    <Link href={`/projects/${pid}`} className="link">
                      {ix.project.get(pid)!.title}
                    </Link>
                    <span className={level === "confirmed" ? "text-xs text-emerald-400" : "text-xs text-amber-300"}>
                      {level === "confirmed" ? "Officially confirmed" : "Reported, not confirmed"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-5">
            <h2 className="display text-xl">Crossover history</h2>
            {crossovers.length ? (
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {crossovers.map((p) => (
                  <li key={p.id}>
                    <Link href={`/projects/${p.id}`} className="link">
                      {p.title}
                    </Link>
                    <span className="text-dim block text-xs">
                      Crosses from {universeName(c.universe)} into {universeName(p.universe)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted mt-2 text-sm">Every confirmed appearance is in {universeName(c.universe)}.</p>
            )}
            {costars.length > 0 && (
              <>
                <p className="eyebrow mt-4 mb-2">Shares the screen most with</p>
                <div className="flex flex-wrap gap-1.5">
                  {costars.map(([id, n]) => (
                    <Link key={id} href={`/characters/${id}`} className="chip">
                      {ix.character.get(id)!.name} <span className="text-dim">×{n}</span>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </section>
          <section className="card p-5">
            <h2 className="display text-xl">Relationships</h2>
            {c.relationships.length === 0 ? (
              <p className="text-muted mt-2 text-sm">None recorded.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {c.relationships.map(([rid, label]) => (
                  <li key={rid} className="flex items-baseline justify-between gap-3 text-sm">
                    <Link href={`/characters/${rid}`} className="link">
                      {ix.character.get(rid)!.name}
                    </Link>
                    <span className="text-dim text-right text-xs">{label}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-5">
            <h2 className="display mb-3 text-xl">Story arc</h2>
            <Spoiler label="Summarises this character's whole journey">
              <ul className="text-muted flex flex-col gap-2 text-sm leading-relaxed">
                {c.arcs.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </Spoiler>
          </section>
        </div>
      </div>
    </Page>
  );
}
