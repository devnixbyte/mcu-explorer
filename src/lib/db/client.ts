import { asc, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { continuityShort, search as memorySearch, STATUS_LABEL, TYPE_LABEL, type SearchResult } from "../derive";
import { buildDataset, isOut, type AlsoListed, type Continuity, type Dataset } from "../schema";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

let db: Db | null = null;
/** Lazily connects with postgres.js. `prepare: false` keeps Supabase's transaction pooler happy. */
export async function getDb(): Promise<Db> {
  if (db) return db;
  // Imported on demand so the JSON-only path never loads a database driver.
  const [{ default: postgres }, { drizzle }] = await Promise.all([
    import("postgres"),
    import("drizzle-orm/postgres-js"),
  ]);
  db = drizzle(postgres(process.env.DATABASE_URL!, { prepare: false }), { schema }) as unknown as Db;
  return db;
}

/** Replaces the database contents with the given dataset. */
export async function seed(db: Db, data: Dataset) {
  await db.transaction(async (tx) => {
    for (const t of [
      schema.episodes,
      schema.seasons,
      schema.updateHistory,
      schema.connections,
      schema.canonClassifications,
      schema.upcoming,
      schema.characters,
      schema.projects,
      schema.universes,
      schema.storylines,
      schema.sources,
      schema.meta,
    ])
      await tx.delete(t);

    await tx.insert(schema.sources).values(data.sources);
    await tx.insert(schema.universes).values(data.universes.map((u, i) => ({ id: u.id, position: i, data: u })));
    await tx.insert(schema.storylines).values(data.storylines.map((s, i) => ({ id: s.id, position: i, data: s })));
    await tx.insert(schema.projects).values(
      data.projects.map((p, i) => ({
        id: p.id,
        position: i,
        title: p.title,
        type: p.type,
        status: p.status,
        releaseDate: p.release,
        universeId: p.universe,
        people: [...p.directors, ...p.cast.flat()].join(" "),
        data: p,
      })),
    );
    await tx.insert(schema.characters).values(
      data.characters.map((c, i) => ({
        id: c.id,
        position: i,
        name: c.name,
        alias: c.alias,
        actors: c.actors.join(" "),
        data: c,
      })),
    );
    await tx.insert(schema.canonClassifications).values(
      Object.entries(data.canon).map(([projectId, c]) => ({
        projectId,
        continuity: c.continuity,
        confidence: c.confidence,
        basis: c.basis,
        explanation: c.explanation,
        sourceId: c.source,
        lastVerified: data.lastVerified.canon,
      })),
    );
    await tx.insert(schema.connections).values(
      data.connections.map((c) => ({
        fromId: c.from,
        toId: c.to,
        type: c.type,
        note: c.note,
        confidence: c.confidence,
        sourceId: c.source,
      })),
    );
    await tx.insert(schema.upcoming).values(
      data.upcoming.map((u, i) => ({
        projectId: u.project,
        position: i,
        data: u,
        lastVerified: data.lastVerified.upcoming,
      })),
    );
    await tx.insert(schema.seasons).values(
      data.seasons.map((s, i) => ({
        projectId: s.project,
        season: s.season,
        position: i,
        wikipedia: s.wikipedia,
        section: s.section ?? null,
        announcedEpisodes: s.announcedEpisodes,
        announcedSource: s.announcedSource ?? null,
        releaseTime: s.releaseTime ?? null,
        nextSeason: s.nextSeason ?? null,
        checked: s.checked ?? null,
      })),
    );
    const eps = data.seasons.flatMap((s) =>
      s.episodes.map((e) => ({
        projectId: s.project,
        season: s.season,
        number: e.number,
        overall: e.overall,
        title: e.title,
        releaseDate: e.date,
        directedBy: e.directedBy,
        writtenBy: e.writtenBy,
        characters: e.characters,
        connections: e.connections,
      })),
    );
    for (let i = 0; i < eps.length; i += 500) await tx.insert(schema.episodes).values(eps.slice(i, i + 500));
    for (let i = 0; i < data.history.length; i += 500)
      await tx.insert(schema.updateHistory).values(
        data.history.slice(i, i + 500).map((h, j) => ({
          id: h.id,
          position: i + j,
          at: h.at,
          origin: h.origin,
          kind: h.kind,
          entity: h.entity,
          ref: h.ref,
          field: h.field ?? null,
          previous: h.previous === undefined ? null : { v: h.previous },
          next: h.next === undefined ? null : { v: h.next },
          source: h.source ?? null,
          note: h.note ?? null,
        })),
      );
    await tx.insert(schema.meta).values([
      { key: "alsoListed", value: data.alsoListed },
      { key: "review", value: data.review },
      { key: "verification", value: data.verification },
      { key: "syncState", value: data.syncState },
    ]);
  });
}

/** Reads everything back and runs it through the same validation as the JSON files. */
export async function loadDatasetFromDb(db: Db): Promise<Dataset> {
  const [
    projects,
    characters,
    universes,
    storylines,
    sources,
    canon,
    connections,
    upcoming,
    meta,
    seasons,
    episodes,
    history,
  ] = await Promise.all([
    db.select().from(schema.projects).orderBy(asc(schema.projects.position)),
    db.select().from(schema.characters).orderBy(asc(schema.characters.position)),
    db.select().from(schema.universes).orderBy(asc(schema.universes.position)),
    db.select().from(schema.storylines).orderBy(asc(schema.storylines.position)),
    db.select().from(schema.sources),
    db.select().from(schema.canonClassifications),
    db.select().from(schema.connections).orderBy(asc(schema.connections.id)),
    db.select().from(schema.upcoming).orderBy(asc(schema.upcoming.position)),
    db.select().from(schema.meta),
    db.select().from(schema.seasons).orderBy(asc(schema.seasons.position)),
    db
      .select()
      .from(schema.episodes)
      .orderBy(asc(schema.episodes.projectId), asc(schema.episodes.season), asc(schema.episodes.number)),
    db.select().from(schema.updateHistory).orderBy(asc(schema.updateHistory.position)),
  ]);
  const metaValue = (key: string) => meta.find((m) => m.key === key)?.value;
  const epsBySeason = new Map<string, typeof episodes>();
  for (const e of episodes) {
    const key = `${e.projectId}#${e.season}`;
    epsBySeason.set(key, [...(epsBySeason.get(key) ?? []), e]);
  }
  // Optional fields are omitted rather than null, so the round trip is exact.
  const opt = <T>(key: string, v: T | null | undefined) => (v == null ? {} : { [key]: v });
  const fallbackDate = new Date().toISOString().slice(0, 10);
  return buildDataset({
    projects: projects.map((p) => p.data),
    characters: characters.map((c) => c.data),
    universes: universes.map((u) => u.data),
    storylines: storylines.map((s) => s.data),
    sources,
    canon: {
      lastVerified: canon[0]?.lastVerified ?? fallbackDate,
      classifications: canon.map((c) => ({
        continuity: c.continuity,
        confidence: c.confidence,
        basis: c.basis,
        source: c.sourceId,
        explanation: c.explanation,
        projects: [c.projectId],
      })),
    },
    connections: {
      connections: connections.map((c) => ({
        from: c.fromId,
        to: c.toId,
        type: c.type,
        note: c.note,
        confidence: c.confidence,
        source: c.sourceId,
      })),
    },
    seasons: seasons.map((s) => ({
      project: s.projectId,
      season: s.season,
      wikipedia: s.wikipedia,
      ...opt("section", s.section),
      announcedEpisodes: s.announcedEpisodes,
      ...opt("announcedSource", s.announcedSource),
      ...opt("releaseTime", s.releaseTime),
      ...opt("nextSeason", s.nextSeason),
      ...opt("checked", s.checked),
      episodes: (epsBySeason.get(`${s.projectId}#${s.season}`) ?? []).map((e) => ({
        number: e.number,
        overall: e.overall,
        title: e.title,
        date: e.releaseDate,
        directedBy: e.directedBy,
        writtenBy: e.writtenBy,
        characters: e.characters,
        connections: e.connections,
      })),
    })),
    history: history.map((h) => ({
      id: h.id,
      at: h.at,
      origin: h.origin,
      kind: h.kind,
      entity: h.entity,
      ref: h.ref,
      ...opt("field", h.field),
      ...(h.previous ? { previous: h.previous.v } : {}),
      ...(h.next ? { next: h.next.v } : {}),
      ...opt("source", h.source),
      ...opt("note", h.note),
    })),
    review: metaValue("review") ?? { conflicts: [], candidates: [], unverified: [], dismissed: [] },
    verification: metaValue("verification") ?? { checked: null, projects: {} },
    syncState: metaValue("syncState") ?? { lastRun: null, ok: true, summary: {} },
    upcoming: {
      lastVerified: upcoming[0]?.lastVerified ?? fallbackDate,
      entries: upcoming.map((u) => u.data),
      alsoListed: (metaValue("alsoListed") as AlsoListed[] | undefined) ?? [],
    },
  });
}

/**
 * Postgres full-text search over projects and characters (prefix matching, ranked), merged
 * with in-memory matches for actors, universes and storylines.
 */
export async function searchDb(db: Db, query: string, limit = 24): Promise<SearchResult[]> {
  const terms = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
  if (terms.join("").length < 2) return [];
  const tsquery = sql`to_tsquery('simple', ${terms.map((t) => `${t}:*`).join(" & ")})`;

  const [projectRows, characterRows, data] = await Promise.all([
    db
      .select({
        data: schema.projects.data,
        canon: schema.canonClassifications.continuity,
        rank: sql<number>`ts_rank(${schema.projects.search}, ${tsquery})`,
      })
      .from(schema.projects)
      .innerJoin(schema.canonClassifications, sql`${schema.canonClassifications.projectId} = ${schema.projects.id}`)
      .where(sql`${schema.projects.search} @@ ${tsquery}`)
      .orderBy(sql`3 desc`)
      .limit(limit),
    db
      .select({ data: schema.characters.data, rank: sql<number>`ts_rank(${schema.characters.search}, ${tsquery})` })
      .from(schema.characters)
      .where(sql`${schema.characters.search} @@ ${tsquery}`)
      .orderBy(sql`2 desc`)
      .limit(limit),
    loadDatasetFromDb(db),
  ]);

  const results: SearchResult[] = [
    ...projectRows.map(({ data: p, canon, rank }) => ({
      kind: isOut(p) ? ("project" as const) : ("upcoming" as const),
      id: p.id,
      title: p.title,
      subtitle: `${TYPE_LABEL[p.type]} · ${p.release?.slice(0, 4) ?? "Undated"} · ${STATUS_LABEL[p.status]} · ${continuityShort(canon as Continuity)}`,
      href: `/projects/${p.id}`,
      score: 50 + Number(rank) * 100,
    })),
    ...characterRows.map(({ data: c, rank }) => ({
      kind: "character" as const,
      id: c.id,
      title: c.name,
      subtitle: c.alias,
      href: `/characters/${c.id}`,
      score: 50 + Number(rank) * 100,
    })),
    ...memorySearch(data, query, limit).filter((r) => ["actor", "universe", "storyline"].includes(r.kind)),
  ];
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
