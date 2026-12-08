import { describe, expect, it } from "vitest";
import { rawData } from "../src/lib/raw";
import { buildDataset, isOut } from "../src/lib/schema";
import { releaseInstant, remaining } from "../src/lib/countdown";
import { upcomingReleases } from "../src/lib/upcoming-releases";

const data = buildDataset(rawData);
const list = upcomingReleases(data);

describe("upcoming release countdown list", () => {
  it("holds only announced, unreleased, uncancelled projects, once each", () => {
    expect(list.length).toBeGreaterThan(5);
    expect(new Set(list.map((r) => r.id)).size).toBe(list.length);
    for (const r of list) {
      const p = data.projects.find((x) => x.id === r.id)!;
      expect(isOut(p), r.id).toBe(false);
      expect(["cancelled", "unconfirmed"]).not.toContain(p.status);
      expect(data.upcoming.some((u) => u.project === r.id), r.id).toBe(true);
    }
    expect(list.some((r) => r.id === "blade-mcu")).toBe(false); // cancelled
  });

  it("gives a countdown date only for confirmed dates, and puts the nearest first", () => {
    for (const r of list) {
      const u = data.upcoming.find((x) => x.project === r.id)!;
      const p = data.projects.find((x) => x.id === r.id)!;
      if (r.date) expect([u.dateStatus, r.date]).toEqual(["confirmed", p.release]);
      else expect(u.dateStatus === "confirmed" && p.status !== "delayed").toBe(false);
    }
    const dated = list.filter((r) => r.date).map((r) => r.date!);
    expect(dated).toEqual([...dated].sort());
    expect(list.findIndex((r) => !r.date)).toBe(dated.length); // every dated item comes before the undated ones
    expect(list[0].id).toBe("avengers-doomsday");
  });

  it("sorts every project into one of the filters (movies, series, animation, specials)", () => {
    for (const r of list) expect(["movie", "series", "animation", "special"]).toContain(r.group);
    expect(new Set(list.map((r) => r.group))).toEqual(new Set(["movie", "series", "animation"])); // no upcoming specials right now
  });
});

describe("countdown maths", () => {
  it("counts to local midnight on the release day, or to an official release time", () => {
    expect(new Date(releaseInstant("2026-12-18")).getHours()).toBe(0);
    expect(new Date(releaseInstant("2026-12-18")).getDate()).toBe(18);
    expect(new Date(releaseInstant("2027-01-13", { time: "18:00", zone: "America/Los_Angeles" })).toISOString()).toBe("2027-01-14T02:00:00.000Z");
  });

  it("never goes negative, and says when the date has arrived", () => {
    const t = Date.UTC(2026, 11, 18);
    expect(remaining(t, t + 5_000)).toEqual({ done: true, days: 0, hours: 0, minutes: 0, seconds: 0 });
    expect(remaining(t, t - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000)).toEqual({ done: false, days: 2, hours: 3, minutes: 4, seconds: 5 });
  });
});
