import type { OrderMode } from "./derive";

/**
 * Timeline views. Plain data in its own module so both server pages and the client explorer can
 * import it (exports of a "use client" file are only references on the server).
 */
export type TimelineMode = OrderMode | "episodes";

export const MODES: { id: TimelineMode; label: string; blurb: string }[] = [
  {
    id: "release",
    label: "Movies & series",
    blurb: "Release order, with upcoming projects at the end. Expand a series to see every episode.",
  },
  {
    id: "episodes",
    label: "Episodes",
    blurb:
      "Every catalogued episode in the order it was released. Dates with a known release time are shown in your time zone.",
  },
  {
    id: "chronological",
    label: "Chronological story",
    blurb: "By when each story takes place on the Sacred Timeline. Placements after Phase 4 are approximate.",
  },
  { id: "theatrical", label: "Theatrical release", blurb: "Films only, in the order they reached cinemas." },
  { id: "essential", label: "Recommended (essential)", blurb: "The shortest route through the major storylines." },
  { id: "character", label: "By character", blurb: "Follow one character's released appearances." },
  { id: "universe", label: "By universe", blurb: "Everything released in one universe, in release order." },
  { id: "multiverse", label: "Multiverse", blurb: "Stories where universes cross, plus the older films they pull in." },
];
