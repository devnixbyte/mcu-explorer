import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { RawData, SyncState } from "../schema";
import { runSync, type SyncResult } from "./pipeline";

/**
 * Where the refresh reads from and writes to. The JSON adapter is used by the CLI, the
 * scheduled GitHub Action and local development; the database adapter by deployments that
 * set DATA_SOURCE=db (e.g. serverless, where the filesystem is read-only).
 */
export interface Storage {
  load(): Promise<RawData>;
  save(data: RawData): Promise<void>;
  saveState(state: SyncState): Promise<void>;
}

const FILES: Record<Exclude<keyof RawData, "projects">, string> = {
  seasons: "seasons.json",
  characters: "characters.json",
  connections: "connections.json",
  canon: "canon.json",
  universes: "universes.json",
  storylines: "storylines.json",
  sources: "sources.json",
  upcoming: "upcoming.json",
  history: "history.json",
  review: "review.json",
  verification: "verification.json",
  syncState: "sync-state.json",
};
const PROJECT_FILES = ["mcu-films", "mcu-series", "legacy", "upcoming"];

export function jsonStorage(dir = path.join(process.cwd(), "data")): Storage {
  const read = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8"));
  // Write to a temporary file and rename, so a crash never leaves a half-written file.
  const write = (f: string, v: unknown) => {
    const target = path.join(dir, f);
    const text = JSON.stringify(v, null, 1) + "\n";
    if (existsSync(target) && readFileSync(target, "utf8") === text) return;
    writeFileSync(`${target}.tmp`, text);
    renameSync(`${target}.tmp`, target);
  };
  const projectFile = new Map<string, string>();
  return {
    async load() {
      const projects = PROJECT_FILES.flatMap((f) => {
        const list = read(`projects/${f}.json`) as { id: string }[];
        list.forEach((p) => projectFile.set(p.id, f));
        return list;
      });
      const raw = { projects } as RawData;
      for (const [key, file] of Object.entries(FILES)) (raw as unknown as Record<string, unknown>)[key] = read(file);
      return raw;
    },
    async save(data) {
      const byFile = new Map<string, unknown[]>(PROJECT_FILES.map((f) => [f, []]));
      for (const p of data.projects as { id: string }[]) byFile.get(projectFile.get(p.id) ?? "upcoming")!.push(p);
      for (const [f, list] of byFile) write(`projects/${f}.json`, list);
      for (const [key, file] of Object.entries(FILES)) write(file, (data as unknown as Record<string, unknown>)[key]);
    },
    async saveState(state) {
      write(FILES.syncState, state);
    },
  };
}

export async function databaseStorage(): Promise<Storage> {
  const { getDb, loadDatasetFromDb, seed } = await import("../db/client");
  const { datasetToRaw } = await import("./pipeline");
  const { buildDataset } = await import("../schema");
  const db = await getDb();
  return {
    async load() {
      return datasetToRaw(await loadDatasetFromDb(db));
    },
    async save(data) {
      await seed(db, buildDataset(data));
    },
    async saveState(state) {
      const current = await loadDatasetFromDb(db);
      await seed(db, { ...current, syncState: state });
    },
  };
}

/**
 * Loads, refreshes and saves. On failure the stored data is left untouched and only the
 * failure is recorded, so the last verified database stays live.
 */
export async function refresh(storage: Storage, opts: Parameters<typeof runSync>[1] = {}) {
  const started = Date.now();
  const lastRun = (opts.now ?? new Date().toISOString()).replace(/\.\d+Z$/, "Z");
  try {
    const current = await storage.load();
    const result: SyncResult = await runSync(current, opts);
    const state: SyncState = { lastRun, ok: true, durationMs: Date.now() - started, summary: result.summary };
    result.data.syncState = state;
    await storage.save(result.data);
    return { ok: true as const, ...result, state };
  } catch (e) {
    const state: SyncState = {
      lastRun,
      ok: false,
      error: e instanceof Error ? e.message.slice(0, 500) : String(e),
      durationMs: Date.now() - started,
      summary: {},
    };
    try {
      await storage.saveState(state);
    } catch {
      // Even the state could not be saved; the data itself is untouched either way.
    }
    return { ok: false as const, state };
  }
}
