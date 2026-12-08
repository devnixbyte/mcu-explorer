import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import { loadDatasetFromDb, searchDb, seed, type Db } from "../src/lib/db/client";
import * as schema from "../src/lib/db/schema";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";

/** Runs the real migrations and queries against an in-process Postgres (PGlite). */
const data = buildDataset(rawData);
let db: Db;

beforeAll(async () => {
  const pg = drizzle(new PGlite(), { schema });
  await migrate(pg, { migrationsFolder: "./drizzle" });
  db = pg as unknown as Db;
  await seed(db, data);
});

describe("postgres data layer", () => {
  it("round-trips the whole dataset", async () => {
    const loaded = await loadDatasetFromDb(db);
    expect(loaded.projects).toEqual(data.projects);
    expect(loaded.characters).toEqual(data.characters);
    expect(loaded.connections).toEqual(data.connections);
    expect(loaded.canon).toEqual(data.canon);
    expect(loaded.upcoming).toEqual(data.upcoming);
    expect(loaded.alsoListed).toEqual(data.alsoListed);
    expect(loaded.seasons).toEqual(data.seasons);
    expect(loaded.history).toEqual(data.history);
    expect(loaded.review).toEqual(data.review);
    expect(loaded.verification).toEqual(data.verification);
  });

  it("is safe to seed twice", async () => {
    await seed(db, data);
    expect((await loadDatasetFromDb(db)).connections).toHaveLength(data.connections.length);
  });

  it("answers full-text queries with prefix matching", async () => {
    expect((await searchDb(db, "endgame"))[0].id).toBe("endgame");
    expect((await searchDb(db, "dooms")).map((r) => r.id)).toContain("avengers-doomsday");
    expect((await searchDb(db, "yelena")).some((r) => r.kind === "character" && r.id === "yelena-belova")).toBe(true);
    expect((await searchDb(db, "florence pugh")).some((r) => r.id === "yelena-belova")).toBe(true);
    expect((await searchDb(db, "earth-828")).some((r) => r.kind === "universe")).toBe(true);
    expect(await searchDb(db, "zzzzqq")).toEqual([]);
    expect(await searchDb(db, "'); drop table projects; --")).toEqual([]);
  });
});
