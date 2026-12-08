import "server-only";
import { z } from "zod";

/**
 * TMDB is used for artwork only. It never decides canon, connections or dates — those come
 * from the curated data. Lookups are by title and year, so no TMDB ids are stored by hand.
 */
const searchSchema = z.object({
  results: z.array(
    z.object({ poster_path: z.string().nullable().optional(), profile_path: z.string().nullable().optional() }),
  ),
});

const WEEK = 60 * 60 * 24 * 7;

export const tmdbConfigured = () => !!process.env.TMDB_API_KEY;

async function tmdb(path: string, params: Record<string, string>) {
  const key = process.env.TMDB_API_KEY;
  if (!key) return null;
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  // v4 read tokens are JWTs and go in the header; v3 keys go in the query string.
  const bearer = key.startsWith("eyJ");
  if (!bearer) url.searchParams.set("api_key", key);
  const res = await fetch(url, {
    headers: bearer ? { Authorization: `Bearer ${key}` } : undefined,
    next: { revalidate: WEEK },
  });
  if (!res.ok) throw new Error(`TMDB responded ${res.status}`);
  return searchSchema.parse(await res.json());
}

const img = (path: string | null | undefined, size: string) =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : null;

export async function portraitFor(actor: string): Promise<string | null> {
  const data = await tmdb("search/person", { query: actor.replace(/\s*\(.*\)$/, "") });
  return img(data?.results[0]?.profile_path, "w185");
}
