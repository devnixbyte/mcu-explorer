import { describe, expect, it } from "vitest";
import { rawData } from "../src/lib/raw";
import { buildDataset, isOfficial } from "../src/lib/schema";
import { colorOf, DEFAULT_FILTERS, DERIVES, LANE_STEP, timelineLayout, passes, type TimelineEvent, type TimelineFilters } from "../src/lib/timeline/layout";
import { changedSettings, DEFAULT_SETTINGS, settingsFromParams, settingsQuery } from "../src/lib/timeline/settings";

const data = buildDataset(rawData);
const today = "2026-11-14";
const universes = data.universes.map((u) => u.id);
const events = (l: ReturnType<typeof timelineLayout>) => l.strands.flatMap((s) => s.events);
const project = (id: string) => data.projects.find((p) => p.id === id)!;

describe("Timeline layout", () => {
  it("draws every record that passes the filters, once, in release order", () => {
    const l = timelineLayout(data, { order: "release", filters: DEFAULT_FILTERS, today });
    const ids = events(l).map((e) => e.project.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(data.projects.filter((p) => passes(data, p, DEFAULT_FILTERS)).length);
    const main = l.strands.find((s) => s.main)!.events.filter((e) => e.project.release).sort((a, b) => a.x - b.x);
    for (let i = 1; i < main.length; i++) expect(main[i].project.release! >= main[i - 1].project.release!).toBe(true);
  });

  it("keeps release dates and in-universe placement separate, and never guesses a placement", () => {
    const rel = timelineLayout(data, { order: "release", filters: DEFAULT_FILTERS, today });
    const chr = timelineLayout(data, { order: "chronological", filters: DEFAULT_FILTERS, today });
    const x = (l: typeof rel, id: string) => events(l).find((e) => e.project.id === id)!.x;
    expect(x(rel, "iron-man")).toBeLessThan(x(rel, "captain-america-first-avenger"));
    expect(x(chr, "captain-america-first-avenger")).toBeLessThan(x(chr, "iron-man"));
    for (const e of events(chr)) expect(e.project.chrono).not.toBeNull();
    const withoutPlacement = data.projects.filter((p) => passes(data, p, DEFAULT_FILTERS) && p.chrono === null).length;
    expect(chr.omitted).toBeGreaterThanOrEqual(withoutPlacement);
    expect(chr.basis).toBe("in-universe");
  });

  it("puts each dated episode on the drawing at episode level", () => {
    const l = timelineLayout(data, { order: "episodes", filters: DEFAULT_FILTERS, today });
    const eps = events(l).filter((e) => e.episode);
    expect(eps.length).toBeGreaterThan(300);
    for (const e of eps) if (e.episode!.date) expect(e.upcoming).toBe(e.episode!.date > today);
  });

  it("reads one branch in universe-specific order, with its crossings beside the records they connect to", () => {
    const l = timelineLayout(data, { order: "universe", universe: "earth-10005", filters: DEFAULT_FILTERS, today });
    expect(l.centre).toBe("earth-10005");
    const centre = l.strands.find((s) => s.main)!;
    expect(centre.universe).toBe("earth-10005");
    expect(centre.lane).toBe(0);
    const crossings = events(l).filter((e) => e.crossing);
    expect(crossings.length).toBeGreaterThan(0);
    for (const c of crossings) {
      expect(c.universe).not.toBe("earth-10005");
      const linked = data.connections.some(
        (k) => (k.from === c.project.id && project(k.to).universe === "earth-10005") || (k.to === c.project.id && project(k.from).universe === "earth-10005"),
      );
      expect(linked, c.project.id).toBe(true);
    }
  });

  it("filters combine", () => {
    const n = (f: Partial<typeof DEFAULT_FILTERS>) => new Set(events(timelineLayout(data, { order: "release", filters: { ...DEFAULT_FILTERS, ...f }, today })).map((e) => e.project.id)).size;
    const all = n({});
    const noMovies = n({ movies: false });
    const canon = n({ confirmedOnly: true });
    const both = n({ movies: false, confirmedOnly: true });
    expect(noMovies).toBeLessThan(all);
    expect(canon).toBeLessThan(all);
    expect(both).toBeLessThan(Math.min(noMovies, canon));
    const onlyCanon = events(timelineLayout(data, { order: "release", filters: { ...DEFAULT_FILTERS, confirmedOnly: true }, today }));
    for (const e of onlyCanon) expect(isOfficial(data.canon[e.project.id])).toBe(true);
    expect(n({ movies: false, series: false, animation: false, specials: false })).toBe(0);
  });

  it("gives a branch the same colour in every view and under every filter", () => {
    const a = timelineLayout(data, { order: "release", filters: DEFAULT_FILTERS, today });
    const b = timelineLayout(data, { order: "release", filters: { ...DEFAULT_FILTERS, series: false }, today });
    for (const s of a.strands) {
      expect(s.color).toBe(colorOf(data, s.universe));
      const other = b.strands.find((x) => x.universe === s.universe);
      if (other) expect(other.color).toBe(s.color);
      expect(s.color).toBe(data.universes.find((u) => u.id === s.universe)!.color);
    }
  });

  it("places labels without overprinting: labels shown together never overlap on a strand", () => {
    const l = timelineLayout(data, { order: "release", filters: DEFAULT_FILTERS, today });
    const span = (e: TimelineEvent) => {
      const w = Math.min(e.project.title.length, 26) * 5.5 + 10;
      return [e.x - w / 2, e.x + w / 2];
    };
    for (const s of l.strands) {
      const shown = s.events.filter((e) => e.label.level < 3);
      for (let i = 0; i < shown.length; i++)
        for (let j = i + 1; j < shown.length; j++) {
          const [a, b] = [shown[i], shown[j]];
          if (a.label.dy !== b.label.dy) continue;
          const [a0, a1] = span(a);
          const [b0, b1] = span(b);
          expect(a1 < b0 || b1 < a0, `${a.project.id} / ${b.project.id}`).toBe(true);
        }
      // Major crossovers always keep a label.
      for (const e of s.events.filter((x) => x.major)) expect(e.label.level).toBe(0);
    }
  });

});

describe("Timeline lane structure", () => {
  const combos: Partial<TimelineFilters>[] = [{}, { movies: false }, { series: false, animation: false }, { confirmedOnly: true }, { upcoming: false }, { completed: false }];
  const layouts = combos.flatMap((f) =>
    (["release", "chronological", "episodes"] as const).map((order) => ({ name: `${order} ${JSON.stringify(f)}`, l: timelineLayout(data, { order, filters: { ...DEFAULT_FILTERS, ...f }, today }) })),
  );

  it("gives every universe on the drawing exactly one lane, a constant step apart, with no gaps", () => {
    for (const { name, l } of layouts) {
      const lanes = l.strands.map((s) => s.lane);
      expect(new Set(lanes).size, name).toBe(lanes.length);
      for (const y of lanes) expect(Math.abs(y % LANE_STEP), name).toBe(0);
      const slots = lanes.map((y) => y / LANE_STEP);
      for (const side of [-1, 1]) {
        const mine = slots.filter((n) => Math.sign(n) === side).map(Math.abs).sort((a, b) => a - b);
        mine.forEach((n, i) => expect(n, `${name} side ${side}`).toBe(i + 1));
      }
      expect(l.strands.find((s) => s.main)!.lane).toBe(0);
    }
  });

  it("only splits a branch off a parent where an official derivation in the data says so", () => {
    for (const { name, l } of layouts) {
      for (const s of l.strands.filter((x) => x.origin === "split")) {
        const parent = l.strands.find((x) => x.universe === s.parent)!;
        expect(parent, name).toBeDefined();
        expect(project(s.split!.record).universe, name).toBe(parent.universe);
        expect(s.split!.y).toBe(parent.lane);
        const backed = data.connections.some(
          (c) => c.from === s.split!.record && project(c.to).universe === s.universe && isOfficial(c) && (DERIVES as readonly string[]).includes(c.type),
        );
        expect(backed, `${name}: ${s.universe} from ${s.split!.record}`).toBe(true);
        // The branch's records sit beyond its bend, never on the parent.
        for (const e of s.events) expect(e.x, name).toBeGreaterThanOrEqual(s.split!.x + s.split!.length - 0.01);
      }
      for (const s of l.strands.filter((x) => x.origin === "independent")) expect(s.split, name).toBeUndefined();
      expect(l.strands.filter((x) => x.origin === "centre")).toHaveLength(1);
    }
  });

  it("keeps the hierarchy: branches of the centre inside independent continuities, sub-branches outside their parent", () => {
    for (const { name, l } of layouts) {
      const centre = l.centre;
      for (const a of l.strands.filter((s) => s.parent === centre))
        for (const b of l.strands.filter((s) => s.origin === "independent" && Math.sign(s.lane) === Math.sign(a.lane)))
          expect(Math.abs(a.lane), `${name}: ${a.universe} vs ${b.universe}`).toBeLessThan(Math.abs(b.lane));
      for (const a of l.strands.filter((s) => s.parent && s.parent !== centre)) {
        const p = l.strands.find((s) => s.universe === a.parent)!;
        expect(Math.sign(a.lane)).toBe(Math.sign(p.lane));
        expect(Math.abs(a.lane)).toBeGreaterThan(Math.abs(p.lane));
      }
    }
  });

  it("records the expected derivations from the current data", () => {
    const l = timelineLayout(data, { order: "release", filters: DEFAULT_FILTERS, today });
    const split = (u: string) => l.strands.find((s) => s.universe === u)!;
    expect(split("tva").split?.record).toBe("endgame");
    expect(split("yfnsm").split?.record).toBe("civil-war");
    expect(split("earth-828").split?.record).toBe("thunderbolts");
    // Older continuities that only cross over later are not drawn as branches of the MCU.
    for (const u of ["raimi", "webb", "earth-10005", "ssu"]) expect(split(u).origin, u).toBe("independent");
    expect(split("unassigned").origin).toBe("independent");
    expect(split("unassigned").level).toBe(3);
  });

  it("routes crossings clear of the markers on lanes they pass", () => {
    for (const { name, l } of layouts.slice(0, 6)) {
      for (const j of l.junctions.filter((x) => x.role === "crossing")) {
        // Points on the curve: the start, and the end point of every cubic segment.
        const all = [...j.path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
        const pts = all.filter((_, i) => i === 0 || i % 3 === 0);
        const ends = new Set([j.from, j.to]);
        const [y0, y1] = [pts[0][1], pts.at(-1)![1]].sort((a, b) => a - b);
        for (const s of l.strands.filter((x) => x.lane > y0 + 1 && x.lane < y1 - 1))
          for (const e of s.events.filter((x) => !ends.has(x.id)))
            for (const [x, y] of pts) expect(Math.hypot(x - e.x, y - e.y) > e.r + 2 || Math.abs(y - s.lane) > 24, `${name}: ${j.id} through ${e.id}`).toBe(true);
      }
    }
  });

  it("draws no decorative strands: every strand is a universe with records, every thread a relationship", () => {
    for (const { name, l } of layouts) {
      for (const s of l.strands) if (!s.main) expect(s.total, `${name} ${s.universe}`).toBeGreaterThan(0);
      for (const j of l.junctions) expect(data.connections[Number(j.id.slice(1))], name).toBeDefined();
    }
  });
});

describe("Timeline settings", () => {
  it("reads shareable settings from the URL and falls back on unknown values", () => {
    expect(settingsFromParams({}, universes)).toEqual(DEFAULT_SETTINGS);
    expect(settingsFromParams({ view: "nonsense", order: "nope", universe: "earth-999999" }, universes)).toEqual(DEFAULT_SETTINGS);
    const s = settingsFromParams({ view: "list", order: "universe" }, universes);
    expect(s).toMatchObject({ view: "list", order: "universe", universe: "earth-616" });
    // Links to the old view names still open the matching view.
    expect(settingsFromParams({ view: "archive" }, universes).view).toBe("list");
    expect(settingsFromParams({ view: "loom" }, universes).view).toBe("map");
  });

  it("writes the URL back and round-trips", () => {
    const s = { ...DEFAULT_SETTINGS, view: "list" as const, order: "chronological" as const, universe: "ssu" };
    const q = new URLSearchParams(settingsQuery(s, "loki"));
    expect(Object.fromEntries(q)).toEqual({ view: "list", order: "chronological", universe: "ssu", focus: "loki" });
    expect(settingsFromParams(Object.fromEntries(q), universes)).toMatchObject({ view: "list", order: "chronological", universe: "ssu" });
    expect(settingsQuery(DEFAULT_SETTINGS)).toBe("");
  });

  it("counts settings that differ from standard", () => {
    expect(changedSettings(DEFAULT_SETTINGS)).toEqual([]);
    expect(changedSettings({ ...DEFAULT_SETTINGS, artwork: false, filters: { ...DEFAULT_FILTERS, movies: false } })).toHaveLength(2);
  });
});
