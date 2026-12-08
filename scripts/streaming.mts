/**
 * Refreshes the streaming database (data/streaming.json). See src/lib/streaming/sync.ts.
 *   pnpm streaming                 Wikidata listings (+ TMDB regional data when TMDB_API_KEY is set)
 *   pnpm streaming --check-links --from=IN
 *                                  also check every direct title link once (slow, ~1 request/s);
 *                                  --from names the country the check runs from (a 404 hides a link there only)
 * Changes go to data/history.json (entity "availability"); anything uncertain goes to data/review.json.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";
import { streamingFileSchema } from "../src/lib/streaming/schema";
import { syncStreaming } from "../src/lib/streaming/sync";

const root = new URL("../", import.meta.url).pathname;
const read = (f: string) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));
const write = (f: string, v: unknown) => writeFileSync(`${root}${f}`, JSON.stringify(v, null, 1) + "\n");

const data = buildDataset(rawData);
const file = streamingFileSchema.parse(read("data/streaming.json"));
const now = new Date();
const result = await syncStreaming(data.projects, file, read("data/history.json"), read("data/review.json"), {
  today: process.argv.find((a) => a.startsWith("--today="))?.split("=")[1] ?? now.toISOString().slice(0, 10),
  now: now.toISOString().replace(/\.\d+Z$/, "Z"),
  tmdbKey: process.env.TMDB_API_KEY || undefined,
  checkLinks: process.argv.includes("--check-links"),
  checkFrom: process.argv.find((a) => a.startsWith("--from="))?.split("=")[1]?.toUpperCase(),
  linkDelay: 800,
  log: (l) => console.log(l),
});
write("data/streaming.json", streamingFileSchema.parse(result.file));
write("data/history.json", result.history);
write("data/review.json", result.review);
console.log(JSON.stringify(result.summary));
if (!result.summary.tmdb) console.log("TMDB_API_KEY not set: listings only; no regional availability was checked.");
