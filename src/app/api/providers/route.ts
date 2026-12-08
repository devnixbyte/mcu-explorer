import { NextResponse } from "next/server";
import { getDataset } from "@/lib/data";
import { streamingFor, streamingMeta } from "@/lib/streaming/data";

/**
 * Where to watch a project: /api/providers?project=<id>. Served from the streaming database
 * (data/streaming.json), the same records the project page shows, so both always agree.
 * Every region is included; the browser picks the reader's.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("project") ?? "";
  const project = (await getDataset()).projects.find((p) => p.id === id);
  if (!project) return NextResponse.json({ error: "Unknown project" }, { status: 404 });
  return NextResponse.json({ data: streamingFor(project.id), meta: streamingMeta() }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
