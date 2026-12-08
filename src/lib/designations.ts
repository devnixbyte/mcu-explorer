import type { Dataset, Designation, DesignationType, DesignationVerification, UniverseContinuityType, UniverseDef } from "./schema";

/** Universe records that hold projects or realities (everything but franchise groupings). */
export const selectableUniverses = (data: Pick<Dataset, "universes">) => data.universes.filter((u) => u.role !== "franchise");

/** Shown wherever a universe has no officially established Earth number. Never replaced by a guess. */
export const NO_DESIGNATION = "Earth designation not officially confirmed";

export const DESIGNATION_TYPE_LABEL: Record<DesignationType, string> = {
  "on-screen": "Shown on screen",
  published: "Official publication",
  comics: "Comics only",
  unconfirmed: "Unverified",
};
export const DESIGNATION_TYPE_DEFINITION: Record<DesignationType, string> = {
  "on-screen": "Shown or spoken in an official Marvel or Sony film or series.",
  published: "Given in an official Marvel, Disney or Sony publication or announcement, such as a handbook or studio statement.",
  comics: "The universe's established number in Marvel Comics continuity, not necessarily used by the films or series.",
  unconfirmed: "Suggested by secondary sources or fan databases; not traced to an official source.",
};
export const DESIGNATION_TYPE_COLOR: Record<DesignationType, string> = {
  "on-screen": "#34d399",
  published: "#38bdf8",
  comics: "#c084fc",
  unconfirmed: "#a1a1aa",
};
export const VERIFICATION_LABEL: Record<DesignationVerification, string> = {
  inspected: "Official source inspected",
  corroborated: "Corroborated by reliable reporting",
  reported: "Reported as an official designation; publication not identified",
  unverified: "Not verified",
};
export const CONTINUITY_TYPE_LABEL: Record<UniverseContinuityType, string> = {
  film: "Film continuity",
  television: "Television continuity",
  "film-and-television": "Film and television continuity",
  animated: "Animated continuity",
  "outside-time": "Outside time",
  grouping: "Grouping of separate continuities",
};

/** The primary Earth number, or null when none is officially established. */
export const earthNumber = (u: Pick<UniverseDef, "earth">) => u.earth.primary?.number ?? null;

/** "Earth-616 · Sacred Timeline", or just the name when there is no official number. */
export const universeLabel = (u: Pick<UniverseDef, "earth" | "name">) => (earthNumber(u) ? `${earthNumber(u)} · ${u.name}` : u.name);

/** Every designation of a universe, primary first. */
export const designationsOf = (u: Pick<UniverseDef, "earth">): (Designation & { primary: boolean })[] => [
  ...(u.earth.primary ? [{ ...u.earth.primary, primary: true }] : []),
  ...u.earth.alternates.map((d) => ({ ...d, primary: false })),
];

/** One row per designation, plus a row for each universe with none: the designation archive. */
export interface DesignationRow {
  universe: UniverseDef;
  designation: (Designation & { primary: boolean }) | null;
}
export function designationRows(data: Dataset): DesignationRow[] {
  return data.universes.flatMap((u): DesignationRow[] => {
    const all = designationsOf(u);
    return all.length ? all.map((designation) => ({ universe: u, designation })) : [{ universe: u, designation: null }];
  });
}

/** Normalises "earth 616", "Earth-616", "e-616", "616" to "616" for matching. */
export const designationKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/^\s*(earth|e)\s*[-–\s]?\s*/, "")
    .replace(/[^0-9a-z]/g, "");

/** The universe whose designation (primary or alternate) matches a query like "Earth-616". */
export function universeByDesignation(data: Dataset, query: string): UniverseDef | null {
  if (!/\d/.test(query)) return null;
  const k = designationKey(query);
  if (!k) return null;
  return (
    data.universes.find((u) => u.earth.primary && designationKey(u.earth.primary.number) === k) ??
    data.universes.find((u) => u.earth.alternates.some((d) => designationKey(d.number) === k)) ??
    null
  );
}
