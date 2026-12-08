import "server-only";
import full from "../../data/artwork.json";

/** Source attribution for a project's artwork (server only: the full record is not sent to browsers). */
export function artworkCredit(id: string): { label: string; href: string | null; license: string } | null {
  const r = (full as { projects: Record<string, { source?: string; kind?: string; page?: string | null; file?: string | null; license?: string; tmdb?: string } | undefined> }).projects[id];
  if (!r?.source) return null;
  const what = r.kind === "title-card" ? "Title card" : r.kind === "season-poster" ? "Season 1 poster" : "Poster";
  if (r.source === "wikipedia" && r.file)
    return { label: `${what} via Wikipedia`, href: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.file.replace(/ /g, "_"))}`, license: r.license ?? "" };
  if (r.source === "marvel") return { label: `${r.kind === "title-card" ? "Logo card" : "Poster"} via Marvel.com`, href: r.page ?? "https://www.marvel.com", license: r.license ?? "" };
  if (r.source === "tmdb" && r.tmdb) return { label: `${what} via TMDB`, href: `https://www.themoviedb.org/${r.tmdb}`, license: r.license ?? "" };
  return null;
}
