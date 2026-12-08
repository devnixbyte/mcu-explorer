/**
 * Refreshes the database from its references and records what changed.
 *   pnpm sync                 refresh data/ (JSON)
 *   pnpm sync --today=YYYY-MM-DD   evaluate release status as of a given day
 * Exits non-zero if the refresh failed (the existing data is left as it was).
 */
import { refresh, jsonStorage, databaseStorage } from "../src/lib/sync/storage";

const today = process.argv.find((a) => a.startsWith("--today="))?.split("=")[1];
const storage = process.env.DATA_SOURCE === "db" && process.env.DATABASE_URL ? await databaseStorage() : jsonStorage();
const result = await refresh(storage, { today });
if (!result.ok) {
  console.error(`Refresh failed: ${result.state.error}`);
  process.exit(1);
}
console.log(JSON.stringify(result.summary));
for (const c of result.changes.slice(0, 40))
  console.log(
    `${c.kind.padEnd(9)} ${c.entity.padEnd(8)} ${c.ref}${c.field ? `.${c.field}` : ""}: ${JSON.stringify(c.previous ?? "")} -> ${JSON.stringify(c.next ?? "")} ${c.note ?? ""}`,
  );
if (result.changes.length > 40) console.log(`… and ${result.changes.length - 40} more`);

// Artwork health on every refresh (local files, sizes, duplicates, mapping). Problems are reported,
// not fixed here: run `pnpm artwork` to re-resolve, and review any new image before it is verified.
if (process.env.DATA_SOURCE !== "db") {
  const { validate } = await import("./validate-artwork.mjs");
  const art = await validate();
  console.log(`artwork: ${art.errors.length} problems, ${art.warnings.length} warnings`);
  for (const e of art.errors.slice(0, 20)) console.log(`  artwork ${e}`);
}
