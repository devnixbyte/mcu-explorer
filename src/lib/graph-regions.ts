/**
 * Presentation-only layout preferences for the Universe map's galaxy view: where around the
 * Sacred Timeline each universe (or franchise grouping) prefers to sit, and which orbit it belongs
 * to. Nothing here is data: it never implies a relationship, and a universe that is not listed
 * gets a direction from its actual connections instead.
 *
 * Angles are in degrees on screen (0 = right, 90 = down, -90 = up).
 */
export const REGION_ANGLE = {
  top: -90,
  "upper-left": -140,
  "upper-right": -40,
  right: 0,
  "lower-right": 45,
  bottom: 90,
  "lower-left": 135,
  left: 180,
} as const;
export type Region = keyof typeof REGION_ANGLE;

/**
 * Orbit level (visual hierarchy only, not canon): 2 major cinematic continuities, 3 alternate and
 * animated realities, 4 smaller or loosely connected continuities.
 */
export type OrbitLevel = 2 | 3 | 4;

export const UNIVERSE_REGION: Record<string, { region: Region; level: OrbitLevel }> = {
  // Fox X-Men continuity grouping (shared history, both timelines, related realities)
  "fox-x-men": { region: "top", level: 2 },
  // Alternate MCU realities
  "what-if": { region: "upper-left", level: 3 },
  tva: { region: "upper-left", level: 3 },
  // Fantastic Four
  "earth-828": { region: "upper-right", level: 2 },
  // Live-action Spider-Man continuities and Sony
  "live-action-spider-man": { region: "right", level: 2 },
  ssu: { region: "right", level: 2 },
  // Animated Spider-Man realities
  "spider-verse": { region: "lower-right", level: 3 },
  noir: { region: "lower-right", level: 4 },
  // Animated X-Men and the Friendly Neighborhood timeline
  "x-men-animated": { region: "lower-left", level: 3 },
  yfnsm: { region: "lower-left", level: 3 },
  // Television and standalone continuities
  "marvel-tv": { region: "left", level: 4 },
  legacy: { region: "left", level: 4 },
  unassigned: { region: "bottom", level: 4 },
};
