import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getDataset, invalidateDataset, usingDatabase } from "@/lib/data";
import { databaseStorage, jsonStorage, refresh } from "@/lib/sync/storage";

// A full refresh reads ~170 reference pages politely (rate-limited), which takes about 30s.
export const maxDuration = 120;

/**
 * Refreshes the data from its references.
 * - Development: open, so the button on /updates works locally.
 * - Production: requires `Authorization: Bearer <CRON_SECRET or REFRESH_TOKEN>`. Vercel Cron
 *   sends CRON_SECRET automatically (see vercel.json).
 * In JSON mode the files in data/ are rewritten (use the scheduled GitHub Action to turn that
 * into a reviewed pull request); in database mode the database is updated and pages revalidated.
 */
function authorised(request: Request) {
  if (process.env.NODE_ENV !== "production") return true;
  const secret = process.env.CRON_SECRET || process.env.REFRESH_TOKEN;
  return !!secret && request.headers.get("authorization") === `Bearer ${secret}`;
}

async function run(request: Request) {
  if (!authorised(request))
    return NextResponse.json(
      { ok: false, error: "Refreshing requires an authorization token on this deployment." },
      { status: 401 },
    );
  const storage = usingDatabase() ? await databaseStorage() : jsonStorage();
  const result = await refresh(storage);
  if (result.ok && usingDatabase()) {
    invalidateDataset();
    revalidatePath("/", "layout");
  }
  return NextResponse.json(
    {
      ok: result.ok,
      state: result.state,
      changes: result.ok ? result.changes.length : 0,
      storage: usingDatabase() ? "database" : "json",
    },
    { status: result.ok ? 200 : 502 },
  );
}

export const POST = run;

/** Cron services call GET; without credentials it only reports the last run. */
export async function GET(request: Request) {
  if (request.headers.get("authorization")) return run(request);
  const { syncState } = await getDataset();
  return NextResponse.json({ state: syncState });
}
