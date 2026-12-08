import Link from "next/link";
import { SourceLink } from "@/components/bits";
import { EarthArt } from "@/components/earth-art";
import { formatDate } from "@/lib/derive";
import { cn } from "@/lib/utils";
import type { Dataset } from "@/lib/schema";
import { SPIDER_VERSE_EARTHS } from "@/lib/spider-verse-earths";

/** Every Earth the Spider-Verse films visit or name, with who comes from it and the source. */
export function SpiderVerseEarths({ data }: { data: Dataset }) {
  const project = new Map(data.projects.map((p) => [p.id, p]));
  const source = new Map(data.sources.map((s) => [s.id, s]));
  return (
    <section className="mt-10" data-testid="spider-verse-earths" aria-labelledby="sv-earths">
      <h2 id="sv-earths" className="display text-3xl">
        Earths in the Spider-Verse films
      </h2>
      <p className="text-muted mt-1 max-w-3xl text-sm">
        The animated films visit or name {SPIDER_VERSE_EARTHS.length} Earths. They are worlds the films pass through,
        not separate continuities, so they are listed here rather than as universes. Each number is as given in
        Wikipedia&apos;s article on the film; the films themselves were not inspected.
      </p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SPIDER_VERSE_EARTHS.map((e) => {
          const s = source.get(e.source);
          return (
            <li key={e.number} className="card group flex flex-col overflow-hidden" data-earth={e.number}>
              <div className="relative h-44 overflow-hidden">
                <EarthArt
                  number={e.number}
                  mark={!e.image}
                  className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105"
                />
                {e.image &&
                  (e.image.kind === "title-card" ? (
                    // A title card is shown whole, never cropped.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={e.image.src}
                      alt={`${e.who}: ${e.image.check.replace(/^Visual check: /, "")}`}
                      width={e.image.width}
                      height={e.image.height}
                      loading="lazy"
                      className="absolute top-1/2 right-4 h-[78%] w-auto -translate-y-1/2 rounded-md shadow-xl ring-1 ring-black/40"
                      data-earth-image
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={e.image.src}
                      alt={`${e.who}: ${e.image.check.replace(/^Visual check: /, "")}`}
                      width={e.image.width}
                      height={e.image.height}
                      loading="lazy"
                      className={cn(
                        "absolute inset-y-0 right-0 h-full w-[62%] [mask-image:linear-gradient(to_right,transparent,black_30%)] transition-transform duration-500 group-hover:scale-105",
                        // A tall full-figure image is shown whole; others fill the space.
                        e.image.height / e.image.width > 1.35
                          ? "object-contain object-right"
                          : "object-cover object-top",
                      )}
                      data-earth-image
                    />
                  ))}
                <div
                  className="from-surface absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t to-transparent"
                  aria-hidden
                />
                <p className="absolute bottom-2 left-4 flex flex-col drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {e.world && (
                    <span className="text-xs font-semibold tracking-[0.2em] text-white/85 uppercase">{e.world}</span>
                  )}
                  <span className="display text-3xl leading-none text-white">{e.number}</span>
                </p>
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-4 pt-3">
                <p className="text-fg text-sm font-semibold">{e.who}</p>
                <p className="text-muted text-sm leading-relaxed">{e.note}</p>
                <p className="text-dim mt-auto pt-1 text-xs">
                  {e.films.map((id, i) => {
                    const p = project.get(id);
                    return (
                      <span key={id}>
                        {i > 0 && " · "}
                        {p ? (
                          <Link className="link" href={`/projects/${id}`}>
                            {p.title.replace(/^Spider-Man: /, "")}
                          </Link>
                        ) : (
                          id
                        )}
                      </span>
                    );
                  })}
                </p>
                {s && (
                  <p className="text-dim text-xs">
                    <SourceLink source={s} /> · checked {formatDate(e.checked)}
                  </p>
                )}
                {e.image && (
                  <p className="text-dim text-xs">
                    Image:{" "}
                    <a className="link" href={e.image.page} target="_blank" rel="noreferrer">
                      Wikipedia (fair use)
                    </a>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
