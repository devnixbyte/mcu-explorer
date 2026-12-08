import "server-only";
import raw from "../../../data/streaming.json";
import { streamingFileSchema, type ProjectStreaming, type StreamingFile } from "./schema";

/** The streaming database, validated once per server process. Pages take only what they show. */
let parsed: StreamingFile | null = null;
export function streamingData(): StreamingFile {
  parsed ??= streamingFileSchema.parse(raw);
  return parsed;
}

/** One project's records and regional checks: small enough to send to the browser with the page. */
export function streamingFor(projectId: string): ProjectStreaming {
  const s = streamingData();
  return {
    records: s.records.filter((r) => r.project === projectId),
    regionChecks: s.regionChecks.filter((c) => c.project === projectId),
  };
}

/** Provider registry and regions, shared by every Where to Watch section. */
export function streamingMeta() {
  const s = streamingData();
  return { providers: s.providers, regions: s.regions, defaultRegion: s.defaultRegion, lastChecked: s.lastChecked };
}
export type StreamingMeta = ReturnType<typeof streamingMeta>;
