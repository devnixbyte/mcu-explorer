import { NextResponse } from "next/server";
import { portraitFor } from "@/lib/tmdb";

/**
 * Resolves an actor portrait (?actor=name) through TMDB. Project posters are not looked up at
 * request time: they come from the verified artwork library (src/lib/artwork.ts, `pnpm artwork`).
 */
export async function GET(request: Request) {
  const actor = new URL(request.url).searchParams.get("actor");
  if (!actor || actor.length > 80) return NextResponse.json({ error: "Pass ?actor=" }, { status: 400 });
  try {
    return NextResponse.json({ url: await portraitFor(actor) });
  } catch (e) {
    console.error("artwork lookup failed", e);
    // Portraits are decorative: fall back to initials rather than failing the page.
    return NextResponse.json({ url: null });
  }
}
