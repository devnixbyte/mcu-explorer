import { sql, type SQL } from "drizzle-orm";
import { customType, date, index, integer, jsonb, pgTable, primaryKey, serial, text } from "drizzle-orm/pg-core";
import type { Character, Project, Season, Storyline, UniverseDef, UpcomingEntry } from "../schema";

/**
 * Postgres schema (Supabase-compatible). Project metadata, canon classifications and graph
 * relationships live in separate tables so each can be updated on its own.
 */
const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const sources = pgTable("sources", {
  id: text().primaryKey(),
  label: text().notNull(),
  url: text().notNull(),
  kind: text().notNull(),
});

export const universes = pgTable("universes", {
  id: text().primaryKey(),
  position: integer().notNull(),
  data: jsonb().$type<UniverseDef>().notNull(),
});

export const storylines = pgTable("storylines", {
  id: text().primaryKey(),
  position: integer().notNull(),
  data: jsonb().$type<Storyline>().notNull(),
});

export const projects = pgTable(
  "projects",
  {
    id: text().primaryKey(),
    position: integer().notNull(),
    title: text().notNull(),
    type: text().notNull(),
    status: text().notNull(),
    releaseDate: date("release_date"),
    universeId: text("universe_id")
      .notNull()
      .references(() => universes.id),
    /** People and roles, flattened for full-text search. */
    people: text().notNull().default(""),
    data: jsonb().$type<Project>().notNull(),
    search: tsvector().generatedAlwaysAs(
      (): SQL =>
        sql`setweight(to_tsvector('simple', ${projects.title}), 'A') || setweight(to_tsvector('simple', ${projects.people}), 'C')`,
    ),
  },
  (t) => [index("projects_search_idx").using("gin", t.search), index("projects_release_idx").on(t.releaseDate)],
);

export const characters = pgTable(
  "characters",
  {
    id: text().primaryKey(),
    position: integer().notNull(),
    name: text().notNull(),
    alias: text().notNull().default(""),
    actors: text().notNull().default(""),
    data: jsonb().$type<Character>().notNull(),
    search: tsvector().generatedAlwaysAs(
      (): SQL =>
        sql`setweight(to_tsvector('simple', ${characters.name} || ' ' || ${characters.alias}), 'A') || setweight(to_tsvector('simple', ${characters.actors}), 'B')`,
    ),
  },
  (t) => [index("characters_search_idx").using("gin", t.search)],
);

/** Curated canon classification. Never derived from an external movie database. */
export const canonClassifications = pgTable("canon_classifications", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  continuity: text().notNull(),
  confidence: text().notNull(),
  basis: text().notNull(),
  explanation: text().notNull(),
  sourceId: text("source_id")
    .notNull()
    .references(() => sources.id),
  lastVerified: date("last_verified").notNull(),
});

export const connections = pgTable(
  "connections",
  {
    id: serial().primaryKey(),
    fromId: text("from_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toId: text("to_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    type: text().notNull(),
    note: text().notNull(),
    confidence: text().notNull(),
    sourceId: text("source_id").notNull(),
  },
  (t) => [index("connections_from_idx").on(t.fromId), index("connections_to_idx").on(t.toId)],
);

export const upcoming = pgTable("upcoming", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  position: integer().notNull(),
  data: jsonb().$type<UpcomingEntry>().notNull(),
  lastVerified: date("last_verified").notNull(),
});

export const seasons = pgTable(
  "seasons",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    season: integer().notNull(),
    position: integer().notNull(),
    wikipedia: text(),
    section: text(),
    announcedEpisodes: integer("announced_episodes"),
    announcedSource: text("announced_source"),
    releaseTime: jsonb("release_time").$type<Season["releaseTime"]>(),
    nextSeason: jsonb("next_season").$type<Season["nextSeason"]>(),
    checked: date(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.season] })],
);

export const episodes = pgTable(
  "episodes",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    season: integer().notNull(),
    number: integer().notNull(),
    overall: integer(),
    title: text().notNull(),
    releaseDate: date("release_date"),
    directedBy: text("directed_by").notNull().default(""),
    writtenBy: text("written_by").notNull().default(""),
    characters: jsonb().$type<string[]>().notNull().default([]),
    connections: jsonb().$type<string[]>().notNull().default([]),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.season, t.number] }), index("episodes_release_idx").on(t.releaseDate)],
);

/** Append-only audit log: what changed, from what, to what, on whose evidence. */
export const updateHistory = pgTable(
  "update_history",
  {
    id: text().primaryKey(),
    position: integer().notNull(),
    at: text().notNull(),
    origin: text().notNull(),
    kind: text().notNull(),
    entity: text().notNull(),
    ref: text().notNull(),
    field: text(),
    /** Wrapped as { v } so a recorded null stays distinct from "not recorded". */
    previous: jsonb().$type<{ v: unknown }>(),
    next: jsonb().$type<{ v: unknown }>(),
    source: text(),
    note: text(),
  },
  (t) => [index("update_history_at_idx").on(t.at), index("update_history_ref_idx").on(t.ref)],
);

/** Small documents: the review queue, verification results, sync state, "also listed". */
export const meta = pgTable("meta", {
  key: text().primaryKey(),
  value: jsonb().$type<unknown>().notNull(),
});
