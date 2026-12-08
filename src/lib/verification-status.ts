import type { Connection, Dataset, DesignationVerification, Project } from "./schema";

/**
 * One verification scale for every kind of record (project facts, relationships, Earth
 * designations), derived from the evidence already stored with each record, so it cannot drift
 * from the data:
 *  - Verified official: confirmed by Marvel, Disney, an official production source or on screen.
 *  - Verified secondary: supported by reputable independent sources (trade press), or by press
 *    plus a matching reference check.
 *  - Community reference: only community-maintained references (Wikipedia, Marvel Database).
 *  - Inferred: a reasonable interpretation, not officially confirmed.
 *  - Unconfirmed: insufficient evidence, or queued for verification.
 *  - Contradicted: sources disagree, or the reference check found a difference.
 */
export const VERIFICATION_STATUSES = [
  "verified-official",
  "verified-secondary",
  "community-reference",
  "inferred",
  "unconfirmed",
  "contradicted",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const STATUS_LABEL: Record<VerificationStatus, string> = {
  "verified-official": "Verified official",
  "verified-secondary": "Verified secondary",
  "community-reference": "Community reference",
  inferred: "Inferred",
  unconfirmed: "Unconfirmed",
  contradicted: "Contradicted",
};
export const STATUS_DEFINITION: Record<VerificationStatus, string> = {
  "verified-official": "Confirmed by Marvel, Disney, an official production source, or on screen.",
  "verified-secondary": "Supported by reputable independent sources.",
  "community-reference": "Supported only by a community-maintained reference such as Wikipedia or the Marvel Database.",
  inferred: "A reasonable interpretation, not officially confirmed.",
  unconfirmed: "Insufficient evidence, or awaiting verification.",
  contradicted: "Sources disagree; the disagreement is recorded and queued for review.",
};
export const STATUS_COLOR: Record<VerificationStatus, string> = {
  "verified-official": "#34d399",
  "verified-secondary": "#60a5fa",
  "community-reference": "#a78bfa",
  inferred: "#f5a524",
  unconfirmed: "#9ca3af",
  contradicted: "#e54855",
};

const isCommunity = (url: string) => /wikipedia\.org|fandom\.com|wikidata\.org/.test(url);

/** Verification of a project's facts (dates, runtime, status), with a one-line basis. */
export function projectStatus(data: Pick<Dataset, "sources" | "review" | "verification">, p: Project): { status: VerificationStatus; basis: string } {
  const conflict = data.review.conflicts.some((c) => c.ref === p.id);
  const checks = Object.values(data.verification.projects[p.id]?.checks ?? {});
  if (conflict || checks.some((c) => c.status === "mismatch"))
    return { status: "contradicted", basis: "The reference disagrees with this record; queued for review." };
  if (data.review.unverified.some((u) => u.ref === p.id && /status/i.test(u.claim)) || p.status === "unconfirmed")
    return { status: "unconfirmed", basis: "The project's status awaits an official statement." };
  const src = p.sources.map((id) => data.sources.find((s) => s.id === id)).filter((s) => !!s);
  if (src.some((s) => s.kind === "official" || s.kind === "on-screen"))
    return { status: "verified-official", basis: "An official Marvel, Disney or studio source is on record." };
  const press = src.filter((s) => s.kind === "press" && !isCommunity(s.url));
  const matched = checks.some((c) => c.status === "match");
  if (press.length >= 2 || (press.length >= 1 && matched))
    return { status: "verified-secondary", basis: "Reputable press coverage, consistent with the reference check." };
  if (matched || src.some((s) => isCommunity(s.url)))
    return { status: "community-reference", basis: "Checked against its Wikipedia article; no official or press source recorded yet." };
  return { status: "unconfirmed", basis: "No source on record yet." };
}

/** A relationship's verification, from its recorded confidence and basis. */
export function connectionStatus(c: Pick<Connection, "confidence">): VerificationStatus {
  switch (c.confidence) {
    case "officially-confirmed":
    case "officially-connected":
      return "verified-official";
    case "strongly-supported":
      return "inferred";
    default:
      return "unconfirmed";
  }
}

/** An Earth designation's verification, from how its number was established. */
export function designationStatus(v: DesignationVerification): VerificationStatus {
  return v === "inspected" ? "verified-official" : v === "corroborated" ? "verified-secondary" : v === "reported" ? "community-reference" : "unconfirmed";
}

export function tally<T>(items: T[], status: (x: T) => VerificationStatus): Record<VerificationStatus, number> {
  const out = Object.fromEntries(VERIFICATION_STATUSES.map((s) => [s, 0])) as Record<VerificationStatus, number>;
  for (const x of items) out[status(x)]++;
  return out;
}
