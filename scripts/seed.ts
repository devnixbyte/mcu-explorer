/**
 * Applies migrations and loads the curated JSON into Postgres.
 * Usage: DATABASE_URL=postgres://... pnpm db:seed
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { seed, type Db } from "../src/lib/db/client";
import * as schema from "../src/lib/db/schema";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL (your Supabase connection string) first.");
  const data = buildDataset(rawData);
  const client = postgres(url, { max: 1, prepare: false });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seed(db as unknown as Db, data);
  console.log(
    `Seeded ${data.projects.length} projects, ${data.characters.length} characters, ${data.connections.length} connections.`,
  );
  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
