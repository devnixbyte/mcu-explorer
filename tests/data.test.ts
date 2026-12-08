import { describe, expect, it } from "vitest";
import { rawData } from "../src/lib/raw";
import { buildDataset, isOut } from "../src/lib/schema";
import {
  buildWatchlist,
  filterProjects,
  firstAppearance,
  indexOf,
  relations,
  search,
  watchOrder,
} from "../src/lib/derive";

const data = buildDataset(rawData);
const ids = (ps: { id: string }[]) => ps.map((p) => p.id);

describe("data integrity", () => {
  it("validates and resolves every cross-reference", () => {
    expect(data.projects.length).toBeGreaterThan(100);
    expect(data.characters.length).toBeGreaterThan(50);
    expect(data.connections.length).toBeGreaterThan(200);
  });

  it("classifies every project exactly once, with a known source", () => {
    const sources = new Set(data.sources.map((s) => s.id));
    for (const p of data.projects) {
      expect(data.canon[p.id], p.id).toBeDefined();
      expect(data.canon[p.id].source === "on-screen" || sources.has(data.canon[p.id].source), p.id).toBe(true);
    }
  });

  it("does not treat every Marvel Studios production as main-continuity canon", () => {
    expect(data.canon["x-men-97"]).toMatchObject({ continuity: "other-marvel", confidence: "unconfirmed" });
    expect(data.canon["fantastic-four-first-steps"].continuity).toBe("fantastic-four");
    expect(data.canon["agents-of-shield"]).toMatchObject({ continuity: "marvel-tv-legacy", confidence: "unconfirmed" });
    expect(data.canon["daredevil-netflix"]).toMatchObject({
      continuity: "mcu-sacred-timeline",
      confidence: "officially-confirmed",
    });
    // Announced Marvel Studios films whose universe isn't established are not assumed canon.
    expect(data.canon["x-men-mcu"].continuity).toBe("canon-unclear");
    expect(data.canon["ghost-rider-2028"].continuity).toBe("canon-unclear");
  });

  it("keeps fan theories out of official canon", () => {
    for (const c of Object.values(data.canon)) expect(c.confidence).not.toBe("fan-theory");
    for (const c of data.connections.filter((x) => x.confidence === "fan-theory")) expect(c.source).toBe("editorial");
  });

  it("rejects a dangling reference", () => {
    const broken = {
      ...rawData,
      connections: {
        connections: [
          {
            from: "iron-man",
            to: "nope",
            type: "continues",
            note: "x",
            confidence: "officially-confirmed",
            source: "on-screen",
          },
        ],
      },
    };
    expect(() => buildDataset(broken)).toThrow(/unknown reference "nope"/);
  });

  it("never has a character appear before the actor's first listed project is released", () => {
    for (const c of data.characters) expect(isOut(firstAppearance(data, c)!), c.id).toBe(true);
  });
});

describe("relations", () => {
  it("links the example chains from the brief", () => {
    const has = (from: string, to: string) => data.connections.some((c) => c.from === from && c.to === to);
    expect(has("iron-man", "the-avengers")).toBe(true);
    expect(has("the-avengers", "age-of-ultron")).toBe(true);
    expect(has("loki", "multiverse-of-madness")).toBe(true);
    expect(has("multiverse-of-madness", "deadpool-and-wolverine")).toBe(true);
    expect(has("wandavision", "agatha-all-along")).toBe(true);
    expect(has("captain-america-first-avenger", "captain-marvel")).toBe(true);
  });

  it("separates prerequisites, continuations and soft links for Endgame", () => {
    const r = relations(data, "endgame");
    expect(ids(r.before.map((l) => l.project))).toContain("infinity-war");
    expect(ids(r.after.map((l) => l.project))).toEqual(expect.arrayContaining(["loki", "far-from-home"]));
    expect(ids(r.related.map((l) => l.project))).toContain("the-avengers");
  });

  it("keeps theories out of the prerequisite list", () => {
    const r = relations(data, "avengers-secret-wars");
    expect(ids(r.before.map((l) => l.project))).toEqual(["avengers-doomsday"]);
    expect(r.related.some((l) => l.connection.confidence === "fan-theory")).toBe(true);
  });
});

describe("watch orders", () => {
  it("theatrical order lists films only", () => {
    const o = watchOrder(data, "theatrical");
    expect(o.every((p) => p.type === "movie")).toBe(true);
    expect(ids(o)).toContain("brand-new-day");
    expect(ids(o)).not.toContain("loki");
  });
  it("universe order lists one universe", () => {
    expect(ids(watchOrder(data, "universe", { universe: "raimi" }))).toEqual([
      "spider-man-2002",
      "spider-man-2",
      "spider-man-3",
    ]);
  });
  it("release order is sorted by date", () => {
    const o = watchOrder(data, "release");
    // Officially connected legacy films count: Blade (1998) is linked through Deadpool & Wolverine.
    expect(o[0].id).toBe("blade");
    expect(ids(o).indexOf("iron-man")).toBeLessThan(ids(o).indexOf("endgame"));
  });
  it("chronological order starts in the past and puts Captain Marvel before Iron Man", () => {
    const o = ids(watchOrder(data, "chronological"));
    expect(o[0]).toBe("eyes-of-wakanda");
    expect(o.indexOf("captain-america-first-avenger")).toBeLessThan(o.indexOf("captain-marvel"));
    expect(o.indexOf("captain-marvel")).toBeLessThan(o.indexOf("iron-man"));
    expect(o).not.toContain("x-men");
  });
  it("character order follows one character", () => {
    const o = ids(watchOrder(data, "character", { character: "yelena-belova" }));
    expect(o).toEqual(["black-widow", "hawkeye", "thunderbolts", "brand-new-day"]);
  });
  it("multiverse order includes legacy films that cross over", () => {
    const o = ids(watchOrder(data, "multiverse"));
    expect(o).toEqual(expect.arrayContaining(["spider-man-2002", "no-way-home", "loki", "deadpool-and-wolverine"]));
    expect(o).not.toContain("iron-man");
  });
});

describe("personalised watchlist", () => {
  it("essential depth is a strict subset of complete depth", () => {
    const e = ids(buildWatchlist(data, ["endgame"], "essential").map((w) => w.project));
    const c = ids(buildWatchlist(data, ["endgame"], "complete").map((w) => w.project));
    expect(e.length).toBeLessThan(c.length);
    expect(c).toEqual(expect.arrayContaining(e));
    expect(e).toEqual(expect.arrayContaining(["iron-man", "the-avengers", "infinity-war", "endgame"]));
    expect(e).not.toContain("thor-dark-world");
  });
  it("ends with the target and never lists unreleased prerequisites", () => {
    const list = buildWatchlist(data, ["avengers-doomsday"], "recommended");
    expect(list.at(-1)?.project.id).toBe("avengers-doomsday");
    expect(list.filter((w) => !w.target).every((w) => isOut(w.project))).toBe(true);
    expect(ids(list.map((w) => w.project))).toContain("fantastic-four-first-steps");
  });
  it("only pulls in legacy films when asked", () => {
    const off = ids(buildWatchlist(data, ["deadpool-and-wolverine"], "complete").map((w) => w.project));
    const on = ids(
      buildWatchlist(data, ["deadpool-and-wolverine"], "complete", { includeLegacy: true }).map((w) => w.project),
    );
    expect(off).not.toContain("logan");
    expect(on).toContain("logan");
  });
  it("respects already-watched titles", () => {
    const list = buildWatchlist(data, ["endgame"], "essential", { skip: ["iron-man"] });
    expect(ids(list.map((w) => w.project))).not.toContain("iron-man");
  });
});

describe("search and filters", () => {
  it("finds projects, characters, actors, universes and storylines", () => {
    expect(search(data, "endgame")[0].id).toBe("endgame");
    expect(search(data, "yelena")[0].kind).toBe("character");
    expect(search(data, "florence pugh").some((r) => r.kind === "actor")).toBe(true);
    expect(search(data, "earth-828").some((r) => r.kind === "universe")).toBe(true);
    expect(search(data, "infinity saga").some((r) => r.kind === "storyline")).toBe(true);
    expect(search(data, "doomsday")[0].kind).toBe("upcoming");
    expect(search(data, "x")).toEqual([]);
  });
  it("filters by canon status, year, type, universe, phase, storyline and character", () => {
    expect(ids(filterProjects(data, { continuity: ["marvel-tv-legacy"], type: ["series"] }))).toContain(
      "agents-of-shield",
    );
    expect(ids(filterProjects(data, { status: ["cancelled"] }))).toEqual(["blade-mcu"]);
    expect(ids(filterProjects(data, { confidence: ["officially-connected"], universe: ["raimi"] })).sort()).toEqual([
      "spider-man-2",
      "spider-man-2002",
      "spider-man-3",
    ]);
    expect(
      filterProjects(data, { from: 2008, to: 2008 })
        .map((p) => p.id)
        .sort(),
    ).toEqual(["incredible-hulk", "iron-man", "punisher-war-zone"].sort());
    // Phase One: six films plus three One-Shots.
    expect(filterProjects(data, { phase: ["1"] })).toHaveLength(9);
    expect(ids(filterProjects(data, { universe: ["earth-828"] }))).toEqual(["fantastic-four-first-steps"]);
    expect(ids(filterProjects(data, { character: "jean-grey" })).sort()).toEqual(["brand-new-day", "x-men-mcu"]);
    expect(filterProjects(data, { storyline: ["fantastic-four"] }).length).toBeGreaterThan(3);
  });
  it("indexes characters by project", () => {
    expect(indexOf(data).charactersIn.get("endgame")!.length).toBeGreaterThan(15);
  });
});
