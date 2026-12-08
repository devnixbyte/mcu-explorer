"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { useState } from "react";
import { TYPE_LABEL, year } from "@/lib/derive";
import type { Project } from "@/lib/schema";
import { isTitleCard, missingArtworkLabel, portraitSrc, posterSources } from "@/lib/artwork";
import { cn } from "@/lib/utils";
import { useTmdbEnabled } from "./providers";

async function artwork(param: string, value: string): Promise<string | null> {
  const res = await fetch(`/api/artwork?${param}=${encodeURIComponent(value)}`);
  return res.ok ? ((await res.json()).url ?? null) : null;
}

/**
 * Poster for a project, from the verified artwork library (src/lib/artwork.ts), framed at 2:3.
 *  - Posters fill the frame; title cards (series with no poster) are shown whole, never cropped.
 *  - If an image fails, it is retried, then its original source is tried; only then does the
 *    placeholder show. No broken-image icon, and never another project's artwork.
 *  - The placeholder states plainly that it is not official artwork.
 */
export function Poster({
  project,
  color,
  className,
  sizes = "200px",
  priority,
}: {
  project: Pick<Project, "id" | "title" | "type" | "release" | "status">;
  color: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const sources = posterSources(project.id);
  const card = isTitleCard(project.id);
  // Index of the source being tried; reset when the project changes (keyed by id below).
  const [attempt, setAttempt] = useState({ id: project.id, i: 0 });
  const i = attempt.id === project.id ? attempt.i : 0;
  const url = sources[i];
  const y = project.release ? year(project as Project) : null;
  return (
    <div
      // A size container: small posters drop the placeholder's secondary lines instead of shrinking them unreadably.
      className={cn("@container bg-surface relative isolate aspect-[2/3] overflow-hidden rounded-[10px]", className)}
      style={{ ["--c" as string]: color }}
      data-artwork={url ? (card ? "title-card" : "poster") : "placeholder"}
    >
      <div
        aria-hidden={!!url}
        className="absolute inset-0 flex flex-col justify-between p-[9%]"
        style={{
          background:
            "radial-gradient(120% 70% at 50% 0%, color-mix(in oklab, var(--c) 55%, transparent), transparent 70%), linear-gradient(180deg, var(--surface-2), var(--bg))",
        }}
      >
        {!url && (
          <>
            <span className="hidden font-mono text-[max(0.55em,9px)] tracking-[0.2em] text-white/70 uppercase @[8rem]:block">
              {project.status === "upcoming" ? "Upcoming" : TYPE_LABEL[project.type]}
            </span>
            <span>
              <span className="display block text-[max(1.25em,9px)] text-balance text-white drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)]">
                {project.title}
              </span>
              <span className="mt-[0.5em] block h-[2px] w-[2.2em] rounded bg-[var(--c)]" />
              <span className="mt-[0.5em] hidden font-mono text-[max(0.6em,9px)] text-white/60 @[8rem]:block">{y ?? "TBA"}</span>
              <span className="mt-[0.6em] hidden font-mono text-[max(0.5em,9px)] tracking-[0.12em] text-white/45 uppercase @[8rem]:block">
                {missingArtworkLabel(project.id)}
              </span>
            </span>
          </>
        )}
      </div>
      {url && card && (
        // Title cards are landscape: shown whole, over a soft blurred copy of themselves.
        <Image src={url} alt="" aria-hidden fill sizes="64px" unoptimized className="scale-150 object-cover opacity-35 blur-2xl" />
      )}
      {url && (
        <Image
          key={url}
          src={url}
          alt={`${project.title} ${card ? "title card" : "poster"}`}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          onError={() => setAttempt({ id: project.id, i: i + 1 })}
          className={card ? "object-contain p-[6%]" : "object-cover"}
        />
      )}
      <div className="pointer-events-none absolute inset-0 rounded-[10px] ring-1 ring-white/10 ring-inset" />
    </div>
  );
}

/** Round character emblem: initials by default, the actor's TMDB portrait when available. */
export function Portrait({
  name,
  actor,
  color,
  className,
}: {
  name: string;
  actor: string;
  color: string;
  className?: string;
}) {
  const enabled = useTmdbEnabled();
  const { data: tmdbUrl } = useQuery({
    queryKey: ["portrait", actor],
    queryFn: () => artwork("actor", actor),
    enabled,
    staleTime: Infinity,
  });
  const url = tmdbUrl ?? portraitSrc(actor);
  const initials = name
    .replace(/\(.*\)/, "")
    .split(/\s+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <div
      className={cn("relative grid aspect-square place-items-center overflow-hidden rounded-full", className)}
      style={{
        background: `radial-gradient(circle at 30% 20%, color-mix(in oklab, ${color} 70%, #000), var(--bg) 75%)`,
        boxShadow: `inset 0 0 0 1px ${color}55`,
      }}
    >
      <span aria-hidden className="display text-[1.6em] text-white/90">
        {initials}
      </span>
      {url && (
        <Image
          src={url}
          alt={`${actor}, who plays ${name}`}
          fill
          sizes="120px"
          unoptimized={!tmdbUrl}
          className="object-cover object-top"
        />
      )}
    </div>
  );
}
