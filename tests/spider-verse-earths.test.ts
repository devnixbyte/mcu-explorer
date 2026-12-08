import { describe, expect, it } from "vitest";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";
import { SPIDER_VERSE_EARTHS } from "../src/lib/spider-verse-earths";

describe("Spider-Verse Earths", () => {
  const data = buildDataset(rawData);
  const projects = new Set(data.projects.map((p) => p.id));
  const sources = new Set(data.sources.map((s) => s.id));

  it("each Earth is listed once, points at real films and has a real source", () => {
    const numbers = SPIDER_VERSE_EARTHS.map((e) => e.number);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const e of SPIDER_VERSE_EARTHS) {
      for (const f of e.films) expect(projects.has(f), `${e.number}: ${f}`).toBe(true);
      expect(sources.has(e.source), `${e.number}: ${e.source}`).toBe(true);
    }
  });

  it("includes the films' main worlds and agrees with the universe records", () => {
    const n = new Set(SPIDER_VERSE_EARTHS.map((e) => e.number));
    for (const x of ["Earth-1610", "Earth-65", "Earth-42", "Earth-928", "Earth-50101", "Earth-138"]) expect(n.has(x)).toBe(true);
    expect(data.universes.find((u) => u.id === "spider-verse")?.earth.primary?.number).toBe("Earth-1610");
    expect(data.universes.find((u) => u.id === "ssu")?.earth.primary?.number).toBe("Earth-688");
  });
});
