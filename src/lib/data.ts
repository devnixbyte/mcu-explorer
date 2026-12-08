import "server-only";
import { cache } from "react";
import { rawData } from "./raw";
import { buildDataset, type Dataset } from "./schema";

let jsonDataset: Dataset | null = null;
/**
 * Database mode: the loaded dataset is kept for a short while instead of being re-read on every
 * request (each load reads every table). A refresh that writes to the database clears it.
 */
const DB_CACHE_MS = 60_000;
let dbDataset: { at: number; data: Promise<Dataset> } | null = null;
export function invalidateDataset() {
  dbDataset = null;
}

/**
 * Single entry point for data on the server.
 * Default: the curated JSON in /data. With DATA_SOURCE=db and DATABASE_URL set, the same
 * dataset is read from Postgres (seeded from that JSON by `pnpm db:seed`).
 */
export const getDataset = cache(async (): Promise<Dataset> => {
  if (process.env.DATA_SOURCE === "db" && process.env.DATABASE_URL) {
    if (dbDataset && Date.now() - dbDataset.at < DB_CACHE_MS) return dbDataset.data;
    const { loadDatasetFromDb, getDb } = await import("./db/client");
    const data = getDb().then(loadDatasetFromDb);
    dbDataset = { at: Date.now(), data };
    // A failed load is not cached.
    data.catch(() => (dbDataset = null));
    return data;
  }
  return (jsonDataset ??= buildDataset(rawData));
});

export const usingDatabase = () => process.env.DATA_SOURCE === "db" && !!process.env.DATABASE_URL;
export const tmdbEnabled = () => !!process.env.TMDB_API_KEY;
