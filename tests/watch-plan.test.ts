import { describe, expect, it } from "vitest";
import { byRelease, indexOf } from "../src/lib/derive";
import { rawData } from "../src/lib/raw";
import { buildDataset, isOfficial, isOut } from "../src/lib/schema";
import {
  applyFilters,
  DOOMSDAY_OFFICIAL,
  buildPlan,
  completionOf,
  episodesOf,
  NO_FILTERS,
  orderPlan,
  PATHS,
  prerequisites,
  watchTime,
} from "../src/lib/watch/plan";

const data = buildDataset(rawData);
const ix = indexOf(data);
const ids = (items: { project: { id: string } }[]) => items.map((w) => w.project.id);

describe("Watch Guide plans", () => {
  it("every path builds from existing project records, with the goal included", () => {
    for (const path of PATHS.filter((p) => p.id !== "custom")) {
      const targets = path.targets ?? ["avengers-doomsday"];
      const items = buildPlan(data, { path: path.id, targets, legacy: path.legacy });
      expect(items.length, path.id).toBeGreaterThan(0);
      for (const w of items) expect(ix.project.get(w.project.id)).toBe(w.project);
      for (const t of targets) expect(ids(items), path.id).toContain(t);
      // Only the goal itself may be unreleased.
      for (const w of items) if (!w.target) expect(isOut(w.project), w.project.id).toBe(true);
    }
  });

  it("direct prerequisites rest on a confirmed (or flagged, strongly supported) connection, never a fan theory", () => {
    const pre = prerequisites(data, ["avengers-doomsday"], { characters: true, legacy: true });
    for (const w of pre.values()) {
      if (w.depth !== 1) continue;
      const links = (ix.incoming.get("avengers-doomsday") ?? []).filter((c) => c.from === w.project.id);
      expect(links.length, w.project.id).toBeGreaterThan(0);
      expect(links.some((c) => isOfficial(c) || c.confidence === "strongly-supported")).toBe(true);
      if (!links.some(isOfficial)) {
        expect(w.uncertain).toBe(true);
        expect(w.relevance).toBe("optional");
      }
    }
    for (const c of data.connections.filter((c) => c.confidence === "fan-theory" || c.confidence === "unconfirmed")) {
      const linked = prerequisites(data, [c.to], { characters: true, legacy: true }).get(c.from);
      // If the title appears at all, it is through some other, confirmed link.
      if (linked) expect(linked.reason).not.toContain("fan");
    }
  });

  it("only goal-adjacent titles are Essential; importance falls with distance", () => {
    const pre = prerequisites(data, ["avengers-doomsday"]);
    for (const w of pre.values()) if (w.relevance === "essential" && !w.target) expect(w.depth! <= 2, w.project.id).toBe(true);
  });

  it("the Essential path never includes unconfirmed links", () => {
    const items = buildPlan(data, { path: "essential", targets: ["avengers-doomsday"], legacy: false });
    expect(items.some((w) => w.uncertain)).toBe(false);
  });

  it("the Essential path for Doomsday keeps the X-Men films, which are confirmed to lead into it", () => {
    const items = buildPlan(data, { path: "essential", targets: ["avengers-doomsday"], legacy: false });
    expect(ids(items)).toEqual(expect.arrayContaining(["x-men", "x2"]));
    // Other Fox films are not pulled in through them.
    expect(ids(items)).not.toContain("x-men-last-stand");
  });

  it("the official Road to Doomsday path is Disney+'s list, exactly, then the film", () => {
    const items = buildPlan(data, { path: "official-doomsday", targets: [], legacy: false });
    expect(ids(items)).toEqual([...DOOMSDAY_OFFICIAL, "avengers-doomsday"]);
    expect(DOOMSDAY_OFFICIAL).toHaveLength(15);
    expect(items.at(-1)!.target).toBe(true);
  });

  it("themed paths stop at the goal's release", () => {
    const items = buildPlan(data, { path: "infinity", targets: ["endgame"], legacy: false });
    const until = ix.project.get("endgame")!.release!;
    for (const w of items) expect((w.project.release ?? "") <= until, w.project.id).toBe(true);
    expect(ids(items)).not.toContain("far-from-home");
  });

  it("custom lists keep the user's order and only real project ids", () => {
    const items = buildPlan(data, { path: "custom", targets: [], legacy: true, custom: ["loki", "not-a-project", "iron-man"] });
    expect(ids(orderPlan(data, items, "custom"))).toEqual(["loki", "iron-man"]);
  });
});

describe("Watch Guide ordering", () => {
  const items = buildPlan(data, { path: "complete", targets: [], legacy: false });

  it("release order follows premiere dates", () => {
    const order = orderPlan(data, items, "release").map((w) => w.project);
    expect(order).toEqual([...order].sort(byRelease));
  });

  it("chronological order uses in-universe placement and never substitutes release order", () => {
    const order = orderPlan(data, items, "chronological").map((w) => w.project);
    const placed = order.filter((p) => p.chrono !== null);
    for (let i = 1; i < placed.length; i++) expect(placed[i].chrono!).toBeGreaterThanOrEqual(placed[i - 1].chrono!);
    // Unplaced titles come after every placed one.
    const firstUnplaced = order.findIndex((p) => p.chrono === null);
    if (firstUnplaced >= 0) expect(order.slice(firstUnplaced).every((p) => p.chrono === null)).toBe(true);
    expect(order[0].chrono).toBe(Math.min(...placed.map((p) => p.chrono!)));
  });

  it("story order puts every title after what it confirmed-continues from", () => {
    const order = ids(orderPlan(data, items, "story"));
    const pos = new Map(order.map((id, i) => [id, i]));
    let checked = 0;
    for (const c of data.connections) {
      if (!isOfficial(c) || !["continues", "sequel", "sets-up"].includes(c.type)) continue;
      if (!pos.has(c.from) || !pos.has(c.to)) continue;
      // Skip links that point backwards in release (flashback set-ups); the order is release-led on cycles.
      const a = ix.project.get(c.from)!;
      const b = ix.project.get(c.to)!;
      if (byRelease(a, b) > 0) continue;
      expect(pos.get(c.from)!, `${c.from} → ${c.to}`).toBeLessThan(pos.get(c.to)!);
      checked++;
    }
    expect(checked).toBeGreaterThan(10);
  });
});

describe("Watch Guide runtime and progress", () => {
  it("films use exact runtimes; series are estimated from released episodes", () => {
    const film = watchTime(data, ix.project.get("iron-man")!);
    expect(film).toEqual({ minutes: 126, estimated: false, episodes: null });
    const series = watchTime(data, ix.project.get("loki")!);
    const released = episodesOf(data, "loki").filter((e) => e.released).length;
    expect(series.estimated).toBe(true);
    expect(series.episodes).toBe(released);
    expect(series.minutes).toBe(released * 50);
  });

  it("one watched episode never completes a series", () => {
    const loki = ix.project.get("loki")!;
    const eps = episodesOf(data, "loki").filter((e) => e.released);
    const one = completionOf(loki, eps, new Set(), new Set([eps[0].key]));
    expect(one.complete).toBe(false);
    expect(one.fraction).toBeCloseTo(1 / eps.length);
    const all = completionOf(loki, eps, new Set(), new Set(eps.map((e) => e.key)));
    expect(all.complete).toBe(true);
    // A series ticked as a whole before episode tracking still counts as watched.
    expect(completionOf(loki, eps, new Set(["loki"]), new Set()).complete).toBe(true);
  });

  it("filters by type, importance, status, universe and year", () => {
    const items = buildPlan(data, { path: "complete", targets: [], legacy: false });
    const done = (id: string) => id === "iron-man";
    expect(applyFilters(items, { ...NO_FILTERS, kinds: ["series"] }, done).every((w) => w.project.type === "series")).toBe(true);
    expect(ids(applyFilters(items, { ...NO_FILTERS, status: "watched" }, done))).toEqual(["iron-man"]);
    expect(applyFilters(items, { ...NO_FILTERS, from: 2019, to: 2019 }, done).every((w) => w.project.release!.startsWith("2019"))).toBe(true);
    expect(applyFilters(items, { ...NO_FILTERS, relevance: ["essential"] }, done).every((w) => w.relevance === "essential")).toBe(true);
    expect(applyFilters(items, { ...NO_FILTERS, query: "winter" }, done).every((w) => /winter/i.test(w.project.title))).toBe(true);
  });
});
