import { describe, expect, it } from "vitest";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";
import { connectionStatus, designationStatus, projectStatus, tally, VERIFICATION_STATUSES } from "../src/lib/verification-status";

const data = buildDataset(rawData);
const P = (id: string) => data.projects.find((p) => p.id === id)!;

describe("verification status", () => {
  it("labels every project, and only from stored evidence", () => {
    const counts = tally(data.projects, (p) => projectStatus(data, p).status);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(data.projects.length);
    for (const p of data.projects) expect(VERIFICATION_STATUSES).toContain(projectStatus(data, p).status);
  });

  it("an official source makes a project verified official; reference checks alone are community reference", () => {
    expect(projectStatus(data, P("visionquest")).status).toBe("verified-official");
    expect(projectStatus(data, P("iron-man")).status).toBe("community-reference");
  });

  it("a project whose status awaits official confirmation is unconfirmed", () => {
    expect(projectStatus(data, P("blade-mcu")).status).toBe("unconfirmed");
  });

  it("fan theories and unconfirmed links are never shown as verified", () => {
    for (const c of data.connections.filter((c) => c.confidence === "fan-theory" || c.confidence === "unconfirmed"))
      expect(connectionStatus(c)).toBe("unconfirmed");
    expect(connectionStatus({ confidence: "strongly-supported" })).toBe("inferred");
    expect(designationStatus("reported")).toBe("community-reference");
    expect(designationStatus("inspected")).toBe("verified-official");
  });
});

describe("27 November 2026 sync", () => {
  it("keeps the live-action Spider-Noir's Ben Reilly separate from every Peter Parker", () => {
    const ben = data.characters.find((c) => c.id === "ben-reilly-noir")!;
    expect(ben.universe).toBe("noir");
    expect(ben.identity).not.toBe("peter-parker");
  });

  it("records Wonder Man's cancellation as reported, not as an official announcement", () => {
    expect(P("wonder-man").statusNote).toMatch(/Not returning/);
    expect(data.review.unverified.some((u) => u.ref === "wonder-man")).toBe(true);
  });

  it("takes Avengers: Doomsday's runtime only from the BBFC record (3 Dec 2026 update)", () => {
    // Until the classification, the record said "Not officially announced" and the director's
    // estimate waited in the review queue; the BBFC record replaced both.
    const p = P("avengers-doomsday");
    expect(p.runtime).toBe("151 min");
    expect(p.sources).toContain("doomsday-bbfc");
    expect(data.sources.find((s) => s.id === "doomsday-bbfc")?.url).toMatch(/bbfc\.co\.uk/);
    expect(data.review.unverified.some((u) => u.ref === "avengers-doomsday" && /runtime/i.test(u.claim))).toBe(false);
    const h = data.history.find((h) => h.id.startsWith("sync1203-") && h.field === "runtime");
    expect(h?.previous).toBe("Not officially announced");
  });

  it("keeps unconfirmed Doomsday details as reported, not fact", () => {
    expect(data.review.unverified.some((u) => u.ref === "avengers-doomsday" && /PG-13/.test(u.claim))).toBe(true);
    expect(data.review.unverified.some((u) => u.ref === "avengers-doomsday" && /premiere/i.test(u.claim))).toBe(true);
    const cast = P("avengers-doomsday").cast.map(([actor]) => actor);
    for (const name of ["Tom Holland", "Mark Ruffalo", "Ryan Reynolds", "Hugh Jackman"]) expect(cast).not.toContain(name);
  });

  it("keeps Endgame Encore's returning actors out of Doomsday's confirmed cast", () => {
    const names = ["Mark Ruffalo", "Owen Wilson", "Ke Huy Quan", "Eugene Cordero", "James Dryden", "Tara Strong", "Elizabeth Olsen"];
    const entry = data.upcoming.find((u) => u.project === "avengers-doomsday")!;
    const confirmed = [...P("avengers-doomsday").cast, ...entry.confirmedCast].map(([actor]) => actor);
    for (const name of names) expect(confirmed).not.toContain(name);
    for (const name of names) expect(entry.reported.some((r) => r.includes(name)), name).toBe(true);
    for (const id of ["bruce-banner", "mobius", "wanda-maximoff"])
      expect(data.characters.find((c) => c.id === id)!.upcoming).toContainEqual(["avengers-doomsday", "reported"]);
    expect(P("endgame-encore").cast.map(([actor]) => actor)).toEqual(expect.arrayContaining(["Mark Ruffalo", "Owen Wilson", "Ke Huy Quan", "Eugene Cordero", "Tara Strong"]));
  });

  it("keeps Doctor Strange and Wong reported, not confirmed, for Doomsday", () => {
    const entry = data.upcoming.find((u) => u.project === "avengers-doomsday")!;
    expect([...P("avengers-doomsday").cast, ...entry.confirmedCast].map(([a]) => a)).not.toContain("Benedict Cumberbatch");
    expect(entry.reported.some((r) => r.includes("Benedict Cumberbatch"))).toBe(true);
    expect(entry.rumors.some((r) => r.includes("Cumberbatch"))).toBe(false);
    for (const id of ["stephen-strange", "wong"])
      expect(data.characters.find((c) => c.id === id)!.upcoming).toEqual([["avengers-doomsday", "reported"]]);
    expect(data.projects.some((p) => p.id === "brand-new-day-extended")).toBe(false);
  });

  it("every history entry from these syncs records its source", () => {
    for (const h of data.history.filter((h) => /^sync(1127|1203[b-e]?|1208)-/.test(h.id) && h.kind === "changed")) expect(h.source, h.id).toBeTruthy();
  });
});
