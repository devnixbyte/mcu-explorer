import { NextResponse } from "next/server";
import { z } from "zod";
import { getDataset, usingDatabase } from "@/lib/data";
import { search } from "@/lib/derive";

const query = z.object({ q: z.string().trim().max(80) });

export async function GET(request: Request) {
  const parsed = query.safeParse({ q: new URL(request.url).searchParams.get("q") ?? "" });
  if (!parsed.success) return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  try {
    if (usingDatabase()) {
      const { getDb, searchDb } = await import("@/lib/db/client");
      return NextResponse.json({ results: await searchDb(await getDb(), parsed.data.q), engine: "postgres-fts" });
    }
    return NextResponse.json({ results: search(await getDataset(), parsed.data.q), engine: "memory" });
  } catch (e) {
    console.error("search failed", e);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
