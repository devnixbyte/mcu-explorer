import manifest_ from "./artwork-manifest.json";

/**
 * The single source of artwork for every part of the site (map, timeline, projects, watch guide,
 * project pages). Built by `pnpm artwork` from data/artwork.json, which also records each image's
 * source page, licence and verification; see scripts/fetch-artwork.mjs.
 */

/** poster: the official poster. season-poster: the series' season 1 poster. title-card: the official title card or logo, shown uncropped. */
export type ArtworkKind = "poster" | "season-poster" | "title-card";

export interface ProjectArtwork {
  status: "verified" | "unverified" | "missing";
  kind?: ArtworkKind;
  /** Local copy, at the source's own resolution. */
  src?: string;
  /** 96 px square for the Universe map. */
  thumb?: string;
  /** The original file at its source, tried if the local copy fails to load. */
  alt?: string;
  width?: number;
  height?: number;
  backdrop?: string;
  /** For missing artwork: the project has not had a poster released yet. */
  unreleased?: boolean;
}

const manifest = manifest_ as {
  projects: Record<string, ProjectArtwork | undefined>;
  portraits: Record<string, { src: string; thumb: string } | undefined>;
};

export const projectArtwork = (id: string): ProjectArtwork | null => manifest.projects[id] ?? null;

/** Poster image for a project, if it has artwork: the full image, or the 96 px map thumbnail. */
export function posterSrc(id: string, variant: "full" | "thumb" = "full"): string | null {
  const a = manifest.projects[id];
  if (!a?.src) return null;
  return variant === "thumb" ? (a.thumb ?? a.src) : a.src;
}

/** Image URLs to try in order: the local copy, the same copy once more, then the original source. */
export function posterSources(id: string): string[] {
  const a = manifest.projects[id];
  if (!a?.src) return [];
  return [a.src, `${a.src}?retry=1`, ...(a.alt ? [a.alt] : [])];
}

export const isTitleCard = (id: string) => manifest.projects[id]?.kind === "title-card";

/** A wide image for hero areas: the backdrop when one exists, else a poster (never a title card, which is not a scene). */
export function heroSrc(id: string): { src: string; kind: "backdrop" | "poster" } | null {
  const a = manifest.projects[id];
  if (a?.backdrop) return { src: a.backdrop, kind: "backdrop" };
  if (a?.src && a.kind !== "title-card") return { src: a.src, kind: "poster" };
  return null;
}

export function portraitSrc(actor: string, variant: "full" | "thumb" = "full"): string | null {
  const p = manifest.portraits[actor.replace(/\s*\(.*\)$/, "")];
  return p ? (variant === "thumb" ? p.thumb : p.src) : null;
}

/** What the placeholder should say when a project has no artwork. */
export const missingArtworkLabel = (id: string) =>
  manifest.projects[id]?.unreleased ? "No official poster yet" : "Artwork unavailable";
