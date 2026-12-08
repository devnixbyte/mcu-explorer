import { describe, expect, it } from "vitest";
import { buildGraph, clusterId, galaxyId } from "../src/lib/graph";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";

const data = buildDataset(rawData);
const open = buildGraph(data, { collapsed: [], showCharacters: false });
const node = (id: string) => open.nodes.find((n) => n.id === id)!;

describe("multiverse graph", () => {
  it("places every project inside its own universe's boundary", () => {
    for (const p of data.projects) {
      const n = node(p.id);
      const g = node(galaxyId(p.universe));
      expect(g, p.universe).toBeDefined();
      expect(Math.hypot(n.x - g.x, n.y - g.y) + n.size / 2, p.id).toBeLessThanOrEqual(g.size / 2);
    }
  });

  it("keeps galaxies from overlapping", () => {
    const gs = open.nodes.filter((n) => n.kind === "galaxy");
    // Every universe has a galaxy except franchise groupings, which are frames, not universes.
    expect(gs).toHaveLength(data.universes.filter((u) => u.role !== "franchise").length);
    for (const a of gs)
      for (const b of gs)
        if (a !== b)
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} / ${b.id}`).toBeGreaterThan((a.size + b.size) / 2);
  });

  it("keeps project nodes from overlapping one another", () => {
    const ps = open.nodes.filter((n) => n.kind === "project");
    let overlaps = 0;
    for (let i = 0; i < ps.length; i++)
      for (let j = i + 1; j < ps.length; j++)
        if (Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) < (ps[i].size + ps[j].size) / 2) overlaps++;
    expect(overlaps).toBe(0);
  });

  it("is deterministic", () => {
    const again = buildGraph(data, { collapsed: [], showCharacters: false });
    expect(again.nodes.map((n) => [n.id, Math.round(n.x), Math.round(n.y)])).toEqual(
      open.nodes.map((n) => [n.id, Math.round(n.x), Math.round(n.y)]),
    );
  });

  it("gives crossover films more weight than ordinary films and series", () => {
    expect(node("endgame").prominence).toBe("hub");
    expect(node("no-way-home").prominence).toBe("hub");
    expect(node("ant-man").prominence).toBe("film");
    expect(node("moon-knight").prominence).toBe("series");
    expect(node("agents-of-shield").uncertain).toBe(true);
    expect(node("avengers-doomsday").upcoming).toBe(true);
  });

  it("bridges universes once per connected pair, accounting for every cross-universe connection", () => {
    const bridges = open.edges.filter((e) => e.type === "bridge");
    const cross = data.connections.filter(
      (c) =>
        data.projects.find((p) => p.id === c.from)!.universe !== data.projects.find((p) => p.id === c.to)!.universe,
    );
    expect(bridges.reduce((s, b) => s + b.links.length, 0)).toBe(cross.length);
    const raimi = bridges.find((b) => b.universes!.includes("raimi") && b.universes!.includes("earth-616"))!;
    expect(raimi.links.map((i) => data.connections[i].to)).toContain("no-way-home");
    expect(open.edges.find((e) => e.id === "spider-man-2002>no-way-home>multiverse")?.cross).toBe(true);
  });

  it("folds a collapsed universe into one node and re-points its links", () => {
    const g = buildGraph(data, { collapsed: ["earth-10005"], showCharacters: false });
    const cluster = g.nodes.find((n) => n.id === clusterId("earth-10005"))!;
    expect(cluster.count).toBe(data.projects.filter((p) => p.universe === "earth-10005").length);
    expect(g.nodes.some((n) => n.id === galaxyId("earth-10005"))).toBe(false);
    expect(
      g.edges.some(
        (e) =>
          (e.source === clusterId("earth-10005") && e.target === "multiverse-of-madness") ||
          (e.target === clusterId("earth-10005") && e.source === "multiverse-of-madness"),
      ),
    ).toBe(true);
    expect(g.edges.find((e) => e.type === "bridge" && e.universes!.includes("earth-10005"))!.source).toBe(
      clusterId("earth-10005"),
    );
  });

  it("adds character nodes inside their own universe", () => {
    const g = buildGraph(data, { collapsed: [], showCharacters: true });
    const logan = g.nodes.find((n) => n.id === "character:logan")!;
    const fox = g.nodes.find((n) => n.id === galaxyId("earth-10005"))!;
    expect(Math.hypot(logan.x - fox.x, logan.y - fox.y)).toBeLessThan(fox.size / 2);
  });
});

describe("Fox X-Men continuity", () => {
  const universeOf = (id: string) => data.projects.find((p) => p.id === id)!.universe;
  const count = (u: string) => data.projects.filter((p) => p.universe === u).length;

  it("assigns the 14 Fox X-Men projects to their continuities, without duplicates", () => {
    expect(["x-men-first-class", "days-of-future-past"].map(universeOf)).toEqual(["fox-shared-history", "fox-shared-history"]);
    for (const id of ["x-men", "x2", "x-men-last-stand", "x-men-origins-wolverine", "the-wolverine"]) expect(universeOf(id), id).toBe("fox-original-timeline");
    for (const id of ["x-men-apocalypse", "dark-phoenix", "deadpool", "deadpool-2", "new-mutants", "deadpool-and-wolverine"]) expect(universeOf(id), id).toBe("earth-10005");
    expect(universeOf("logan")).toBe("fox-logan-future");
    expect(count("fox-shared-history") + count("fox-original-timeline") + count("earth-10005") + count("fox-logan-future")).toBe(14);
    expect(count("fox-x-men")).toBe(0);
    expect(new Set(data.projects.map((p) => p.id)).size).toBe(data.projects.length);
  });

  it("records the 1973 divergence and the related realities as lineage, not as projects", () => {
    const u = (id: string) => data.universes.find((x) => x.id === id)!;
    for (const id of ["fox-original-timeline", "earth-10005"])
      expect(u(id).lineage[0]).toMatchObject({ relation: "diverges-from", universe: "fox-shared-history", at: "days-of-future-past", year: 1973 });
    expect(u("fox-logan-future").lineage[0]).toMatchObject({ relation: "part-of", universe: "earth-10005" });
    for (const id of ["fox-shared-history", "fox-original-timeline", "earth-10005", "fox-logan-future"]) expect(u(id).group).toBe("fox-x-men");
    expect(u("fox-x-men").role).toBe("franchise");
  });

  it("lays the franchise out as shared history, then the divergence, then the two timelines side by side", () => {
    const g = (u: string) => node(galaxyId(u));
    const junction = open.nodes.find((n) => n.kind === "junction")!;
    expect(junction.ref).toBe("days-of-future-past");
    expect(g("fox-shared-history").y).toBeLessThan(junction.y);
    expect(junction.y).toBeLessThan(g("fox-original-timeline").y);
    expect(junction.y).toBeLessThan(g("earth-10005").y);
    expect(Math.abs(g("fox-original-timeline").y - g("earth-10005").y)).toBeLessThan(5);
    expect(g("fox-original-timeline").x).toBeLessThan(g("earth-10005").x);
    // Logan's future sits beneath the timeline it belongs to.
    expect(g("fox-logan-future").y).toBeGreaterThan(g("earth-10005").y);
    const frame = open.nodes.find((n) => n.kind === "franchise")!;
    for (const u of ["fox-shared-history", "fox-original-timeline", "earth-10005", "fox-logan-future"])
      expect(Math.hypot(g(u).x - frame.x, g(u).y - frame.y) + g(u).size / 2, u).toBeLessThanOrEqual(frame.size / 2);
    const lineage = open.edges.filter((e) => e.type === "lineage");
    expect(lineage.filter((e) => e.relation === "diverges-from")).toHaveLength(3);
    expect(lineage.map((e) => e.relation)).toContain("part-of");
  });

  it("places records in story order, so a well-connected film is not put at the centre", () => {
    const centre = node(galaxyId("earth-10005"));
    const dist = (id: string) => Math.hypot(node(id).x - centre.x, node(id).y - centre.y);
    // Apocalypse (1983) is earliest, so it sits at the centre; Deadpool & Wolverine (2024) far out.
    expect(dist("x-men-apocalypse")).toBeLessThan(1);
    expect(dist("deadpool-and-wolverine")).toBeGreaterThan(dist("dark-phoenix"));
    // The New Mutants has no stated setting: unplaced, not given a date.
    expect(node("new-mutants").unplaced).toBe(true);
    expect(open.nodes.some((n) => n.id === "caption:earth-10005")).toBe(true);
    const sacred = node(galaxyId("earth-616"));
    expect(Math.hypot(node("endgame").x - sacred.x, node("endgame").y - sacred.y)).toBeGreaterThan(50);
  });
});

describe("Live-action Spider-Man universes", () => {
  const u = (id: string) => data.universes.find((x) => x.id === id)!;
  const ch = (id: string) => data.characters.find((x) => x.id === id)!;

  it("keeps Raimi (Earth-96283) and Webb (Earth-120703) as separate universes with their own films", () => {
    expect(u("raimi").earth.primary!.number).toBe("Earth-96283");
    expect(u("webb").earth.primary!.number).toBe("Earth-120703");
    expect(data.projects.filter((p) => p.universe === "raimi").map((p) => p.id).sort()).toEqual(["spider-man-2", "spider-man-2002", "spider-man-3"]);
    expect(data.projects.filter((p) => p.universe === "webb").map((p) => p.id).sort()).toEqual(["amazing-spider-man", "amazing-spider-man-2"]);
    for (const id of ["raimi", "webb"]) expect(u(id).group).toBe("live-action-spider-man");
    expect(u("live-action-spider-man").role).toBe("franchise");
    expect(u("earth-616").group).toBeNull();
    expect(node(galaxyId("raimi")).id).not.toBe(node(galaxyId("webb")).id);
  });

  it("keeps each universe's characters as separate records, grouped only by identity", () => {
    const peters = data.characters.filter((c) => c.identity === "peter-parker");
    expect(peters.map((p) => [p.universe, p.actors[0]]).sort()).toEqual([
      ["earth-616", "Tom Holland"],
      ["raimi", "Tobey Maguire"],
      ["webb", "Andrew Garfield"],
    ]);
    for (const p of peters) expect(p.appearances, p.id).toContain("no-way-home");
    // Each version's own films stay its own.
    expect(ch("peter-parker-raimi").appearances).not.toContain("amazing-spider-man");
    expect(ch("peter-parker-webb").appearances).not.toContain("spider-man-2002");
    for (const id of ["mary-jane-watson-raimi", "harry-osborn-raimi", "norman-osborn-raimi", "otto-octavius-raimi", "flint-marko-raimi", "eddie-brock-raimi", "curt-connors-raimi", "j-jonah-jameson-raimi", "may-parker-raimi", "ben-parker-raimi"])
      expect(ch(id).universe, id).toBe("raimi");
    for (const id of ["gwen-stacy-webb", "harry-osborn-webb", "max-dillon-webb", "curt-connors-webb", "aleksei-sytsevich-webb", "richard-parker-webb", "george-stacy-webb", "may-parker-webb", "ben-parker-webb"])
      expect(ch(id).universe, id).toBe("webb");
    // The Raimi Eddie Brock is not Sony's: two records, one identity.
    expect(ch("eddie-brock").universe).toBe("ssu");
    expect(ch("eddie-brock-raimi").identity).toBe(ch("eddie-brock").identity);
  });

  it("joins the three Spider-Man continuities at No Way Home without merging them", () => {
    expect(data.projects.filter((p) => p.id === "no-way-home")).toHaveLength(1);
    const junction = open.nodes.find((n) => n.id === "crossover:earth-616:no-way-home")!;
    expect(junction).toMatchObject({ kind: "junction", junction: "crossover", ref: "no-way-home" });
    const into = open.edges.filter((e) => e.target === junction.id).map((e) => e.source).sort();
    expect(into).toEqual([galaxyId("raimi"), galaxyId("webb")]);
    expect(open.edges.some((e) => e.source === junction.id && e.target === "no-way-home")).toBe(true);
    // Separate boundaries: the two galaxies do not overlap each other or Earth-616.
    const g = (id: string) => node(galaxyId(id));
    for (const [a, b] of [["raimi", "webb"], ["raimi", "earth-616"], ["webb", "earth-616"]])
      expect(Math.hypot(g(a).x - g(b).x, g(a).y - g(b).y)).toBeGreaterThan((g(a).size + g(b).size) / 2);
  });
});

describe("Galaxy layout", () => {
  const g = (u: string) => node(galaxyId(u));
  const frame = (f: string) => open.nodes.find((n) => n.id === `franchise:${f}`)!;
  const angle = (x: number, y: number) => (Math.atan2(y, x) * 180) / Math.PI;

  it("puts the Sacred Timeline at the centre as the largest universe", () => {
    expect(g("earth-616").x).toBe(0);
    expect(g("earth-616").y).toBe(0);
    for (const n of open.nodes.filter((x) => x.kind === "galaxy" && x.universe !== "earth-616")) expect(n.size).toBeLessThan(g("earth-616").size);
  });

  it("arranges universes in their regions around it", () => {
    const fox = frame("fox-x-men");
    expect(fox.y).toBeLessThan(0); // above
    expect(Math.abs(angle(fox.x, fox.y) + 90)).toBeLessThan(40);
    const spidey = frame("live-action-spider-man");
    expect(spidey.x).toBeGreaterThan(0); // to the right
    expect(g("ssu").x).toBeGreaterThan(0);
    expect(g("spider-verse").x).toBeGreaterThan(0);
    expect(g("spider-verse").y).toBeGreaterThan(0); // lower right
    expect(g("x-men-animated").x).toBeLessThan(0);
    expect(g("x-men-animated").y).toBeGreaterThan(0); // lower left
    expect(g("legacy").x).toBeLessThan(0); // left
  });

  it("keeps a generous gap between every pair of universes", () => {
    const bodies = [
      ...open.nodes.filter((n) => n.kind === "galaxy" && !data.universes.find((u) => u.id === n.universe)!.group),
      ...open.nodes.filter((n) => n.kind === "franchise"),
    ];
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const [a, b] = [bodies[i], bodies[j]];
        expect(Math.hypot(a.x - b.x, a.y - b.y) - (a.size + b.size) / 2, `${a.id} / ${b.id}`).toBeGreaterThan(100);
      }
    // Orbit rings are guides only: drawn, but never edges.
    expect(open.nodes.filter((n) => n.kind === "orbit").length).toBeGreaterThan(0);
    expect(open.edges.some((e) => e.source.startsWith("orbit:") || e.target.startsWith("orbit:"))).toBe(false);
  });

  it("offers a relationship layout over the same data, also without overlaps", () => {
    const rel = buildGraph(data, { collapsed: [], showCharacters: false, layout: "relationship" });
    expect(rel.nodes.filter((n) => n.kind === "project")).toHaveLength(data.projects.length);
    expect(rel.edges.filter((e) => e.type !== "lineage").length).toBe(open.edges.filter((e) => e.type !== "lineage").length);
    const gs = rel.nodes.filter((n) => n.kind === "galaxy");
    for (const a of gs) for (const b of gs) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.size + b.size) / 2);
  });
});

describe("Graph performance safeguards", () => {
  it("places character nodes without overlapping projects or each other", () => {
    const g = buildGraph(data, { collapsed: [], showCharacters: true });
    const all = g.nodes.filter((n) => n.kind === "character" || n.kind === "project");
    for (let a = 0; a < all.length; a++)
      for (let b = a + 1; b < all.length; b++)
        expect(Math.hypot(all[a].x - all[b].x, all[a].y - all[b].y), `${all[a].id} / ${all[b].id}`).toBeGreaterThanOrEqual((all[a].size + all[b].size) / 2 - 1);
  });
});

describe("Portrait (tall) layout", () => {
  const galaxies = (g: ReturnType<typeof buildGraph>) => g.nodes.filter((n) => n.kind === "galaxy" || n.kind === "cluster" || n.kind === "franchise");
  const extent = (g: ReturnType<typeof buildGraph>) => {
    const gs = galaxies(g);
    const xs = gs.flatMap((n) => [n.x - n.size / 2, n.x + n.size / 2]);
    const ys = gs.flatMap((n) => [n.y - n.size / 2, n.y + n.size / 2]);
    return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };

  it("stacks universes into a taller arrangement for portrait screens", () => {
    const wide = extent(buildGraph(data, { collapsed: [], showCharacters: false, shape: "wide" }));
    const tall = extent(buildGraph(data, { collapsed: [], showCharacters: false, shape: "tall" }));
    expect(tall.h / tall.w).toBeGreaterThan(wide.h / wide.w * 1.3);
  });

  it("never lets two universes overlap, and keeps the Sacred Timeline at the centre", () => {
    const g = buildGraph(data, { collapsed: [], showCharacters: false, shape: "tall" });
    const gs = g.nodes.filter((n) => n.kind === "galaxy");
    for (let a = 0; a < gs.length; a++)
      for (let b = a + 1; b < gs.length; b++)
        expect(Math.hypot(gs[a].x - gs[b].x, gs[a].y - gs[b].y), `${gs[a].id} / ${gs[b].id}`).toBeGreaterThan((gs[a].size + gs[b].size) / 2);
    const sacred = gs.find((n) => n.universe === "earth-616")!;
    expect(Math.hypot(sacred.x, sacred.y)).toBeLessThan(1);
  });

  it("keeps every project inside its own universe and the data unchanged", () => {
    const wide = buildGraph(data, { collapsed: [], showCharacters: false, shape: "wide" });
    const tall = buildGraph(data, { collapsed: [], showCharacters: false, shape: "tall" });
    expect(tall.nodes.filter((n) => n.kind === "project").length).toBe(wide.nodes.filter((n) => n.kind === "project").length);
    expect(tall.edges.length).toBe(wide.edges.length);
    // Relative positions inside each universe are identical; only universe centres move.
    const off = (g: typeof wide, id: string) => {
      const n = g.nodes.find((x) => x.id === id)!;
      const c = g.nodes.find((x) => x.kind === "galaxy" && x.universe === n.universe)!;
      return [Math.round(n.x - c.x), Math.round(n.y - c.y)];
    };
    for (const id of ["iron-man", "endgame", "loki", "logan"]) expect(off(tall, id)).toEqual(off(wide, id));
  });
});
