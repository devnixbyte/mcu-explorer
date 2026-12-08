import { describe, expect, it } from "vitest";
import { designationKey, designationsOf, earthNumber, universeByDesignation } from "../src/lib/designations";
import { search } from "../src/lib/derive";
import { rawData } from "../src/lib/raw";
import { buildDataset, type RawData } from "../src/lib/schema";

const data = buildDataset(rawData);
const u = (id: string) => data.universes.find((x) => x.id === id)!;

describe("Earth designations", () => {
  it("records a designation decision for every universe, with a verification date", () => {
    for (const x of data.universes) {
      expect(x.earth.lastVerified, x.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (!x.earth.primary) expect(x.earth.note, `${x.id} explains why there is no number`).toBeTruthy();
    }
  });

  it("traces every designation to a recorded source, and the primary is never unconfirmed", () => {
    const sources = new Set(data.sources.map((s) => s.id));
    for (const x of data.universes) {
      for (const d of designationsOf(x)) {
        expect(sources.has(d.source), `${x.id} ${d.number}`).toBe(true);
        expect(d.appearsIn.length, `${x.id} ${d.number} says where it appears`).toBeGreaterThan(20);
      }
      if (x.earth.primary) {
        expect(x.earth.primary.type).not.toBe("unconfirmed");
        expect(x.earth.primary.verification).not.toBe("unverified");
      }
    }
  });

  it("never assigns one number to two universes", () => {
    const owner = new Map<string, string>();
    for (const x of data.universes)
      for (const d of designationsOf(x)) {
        expect(owner.get(d.number) ?? x.id, d.number).toBe(x.id);
        owner.set(d.number, x.id);
      }
  });

  it("keeps the researched results", () => {
    expect(earthNumber(u("earth-616"))).toBe("Earth-616");
    expect(u("earth-616").earth.primary!.type).toBe("on-screen");
    // Earth-199999 is kept separately (handbook and Spider-Verse uses), never merged with Earth-616.
    expect(u("earth-616").earth.alternates.filter((d) => d.number === "Earth-199999").map((d) => d.type).sort()).toEqual(["on-screen", "published"]);
    expect(earthNumber(u("earth-10005"))).toBe("Earth-10005");
    expect(earthNumber(u("earth-828"))).toBe("Earth-828");
    expect(u("earth-828").earth.primary!.verification).toBe("inspected");
    expect(earthNumber(u("spider-verse"))).toBe("Earth-1610");
    expect(earthNumber(u("ssu"))).toBe("Earth-688");
    expect(earthNumber(u("x-men-animated"))).toBe("Earth-92131");
    // No official number: kept unassigned, with any fan numbers only as unconfirmed alternates.
    for (const id of ["tva", "what-if", "yfnsm", "marvel-tv", "legacy", "noir", "unassigned", "fox-x-men", "fox-shared-history", "fox-original-timeline", "fox-logan-future"])
      expect(earthNumber(u(id)), id).toBeNull();
    // Fan-database numbers stay unconfirmed alternates; an untraceable one is not recorded at all.
    expect(u("fox-logan-future").earth.alternates.map((d) => [d.number, d.type])).toEqual([["Earth-17315", "unconfirmed"]]);
    expect(data.universes.some((x) => designationsOf(x).some((d) => d.number === "Earth-41578"))).toBe(false);
    // Raimi and Webb: published reference numbers, reported (publication not identified), never on screen.
    for (const [id, n] of [["raimi", "Earth-96283"], ["webb", "Earth-120703"]] as const) {
      expect(u(id).earth.primary).toMatchObject({ number: n, type: "published", verification: "reported" });
      expect(u(id).earth.primary!.note).toMatch(/Not stated in the films/);
      expect(designationsOf(u(id)).some((d) => d.type === "on-screen")).toBe(false);
    }
  });

  it("rejects data that breaks the rules", () => {
    const clone = (): RawData => JSON.parse(JSON.stringify(rawData));
    const shared = clone();
    (shared.universes as { id: string; earth: { primary: unknown } }[]).find((x) => x.id === "raimi")!.earth.primary = u("earth-616").earth.primary;
    expect(() => buildDataset(shared)).toThrow(/Earth-616 is assigned to both/);
    const unconfirmed = clone();
    const logan = (unconfirmed.universes as { id: string; earth: { primary: unknown; alternates: unknown[] } }[]).find((x) => x.id === "fox-logan-future")!;
    logan.earth.primary = logan.earth.alternates[0];
    expect(() => buildDataset(unconfirmed)).toThrow(/unconfirmed designation cannot be primary/);
  });

  it("finds a universe by its number, however it is typed", () => {
    for (const q of ["Earth-616", "earth 616", "616", "E-616"]) expect(universeByDesignation(data, q)?.id, q).toBe("earth-616");
    expect(universeByDesignation(data, "Earth-199999")?.id).toBe("earth-616");
    expect(universeByDesignation(data, "Earth-10005")?.id).toBe("earth-10005");
    expect(universeByDesignation(data, "Earth-12345")).toBeNull();
    expect(designationKey("Earth-1610")).toBe("1610");
    const top = search(data, "Earth-616")[0];
    expect(top.kind).toBe("universe");
    expect(top.href).toBe("/universes/earth-616");
    expect(search(data, "Earth-96283")[0].href).toBe("/universes/raimi");
  });
});
