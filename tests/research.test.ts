import { describe, expect, it } from "vitest";
import { arcsOf, episodeTimeline, relations, seriesProgress } from "../src/lib/derive";
import { rawData } from "../src/lib/raw";
import { buildDataset, isOut } from "../src/lib/schema";

/** Facts established by the 14 November 2026 research audit; these guard against regressions. */
const data = buildDataset(rawData);
const P = (id: string) => data.projects.find((p) => p.id === id)!;
const TODAY = "2026-11-14";

describe("research audit facts", () => {
  it("VisionQuest: 8 of 8 episodes released, finale 10 Nov 2026 (US), completed", () => {
    const prog = seriesProgress(data, "visionquest", TODAY)!;
    expect(prog.total).toBe(8);
    expect(prog.released).toBe(8);
    expect(prog.finale).toBe("2026-11-10");
    expect(P("visionquest").status).toBe("completed");
    // Disney+ released it at 6 p.m. Pacific, i.e. 11 November in India.
    expect(data.seasons.find((s) => s.project === "visionquest")!.releaseTime).toMatchObject({
      time: "18:00",
      zone: "America/Los_Angeles",
    });
  });

  it("does not mark a series completed just because it premiered", () => {
    // Half-way through VisionQuest's run it was ongoing, not completed.
    const mid = seriesProgress(data, "visionquest", "2026-10-25")!;
    expect(mid.released).toBe(4);
    expect(mid.seasons[0].state).toBe("ongoing");
  });

  it("forms the WandaVision trilogy, connected in order", () => {
    const [arc] = arcsOf(data, "agatha-all-along");
    expect(arc.storyline.ordered).toEqual(["wandavision", "agatha-all-along", "visionquest"]);
    expect(arc.prev?.id).toBe("wandavision");
    expect(arc.next?.id).toBe("visionquest");
    expect(relations(data, "visionquest").before.map((l) => l.project.id)).toEqual(
      expect.arrayContaining(["wandavision", "agatha-all-along"]),
    );
  });

  it("connects No Way Home to the Raimi and Webb continuities with explanations", () => {
    const into = data.connections.filter((c) => c.to === "no-way-home" && c.type === "multiverse");
    expect(into.map((c) => c.from)).toEqual(
      expect.arrayContaining([
        "spider-man-2002",
        "spider-man-2",
        "spider-man-3",
        "amazing-spider-man",
        "amazing-spider-man-2",
      ]),
    );
    for (const c of into) expect(c.note.length).toBeGreaterThan(5);
  });

  it("keeps Avengers: Doomsday's links to announced cast, not rumours", () => {
    const entry = data.upcoming.find((u) => u.project === "avengers-doomsday")!;
    expect(P("avengers-doomsday")).toMatchObject({ release: "2026-12-18", status: "upcoming" });
    expect(entry.confirmedCast.map(([a]) => a)).toContain("Alan Cumming");
    expect(entry.confirmedCast.map(([a]) => a)).not.toContain("Hugh Jackman");
    for (const c of data.connections.filter((x) => x.to === "avengers-doomsday" && /announced cast/.test(x.note)))
      expect(c.source).toBe("doomsday-wiki");
  });

  it("records the upcoming slate with honest dates", () => {
    expect(P("avengers-secret-wars").release).toBe("2027-12-17");
    expect(P("yfnsm-season-2").release).toBe("2027-01-13");
    expect(P("x-men-97-season-3").release).toBeNull();
    expect(data.upcoming.find((u) => u.project === "x-men-97-season-3")!.window).toBe("2027");
    expect(data.upcoming.find((u) => u.project === "daredevil-born-again-s3")!.window).toBe("March 2027 (expected)");
    expect(P("blade-mcu").status).toBe("cancelled");
    expect(P("zodiac").universe).toBe("unassigned");
    for (const id of ["ghost-rider-2028", "black-panther-3", "armor-wars", "shang-chi-2", "nova", "zodiac"])
      expect(isOut(P(id)), id).toBe(false);
  });

  it("tracks Wonder Man's cancelled second season at season level", () => {
    expect(P("wonder-man").status).toBe("completed");
    expect(data.seasons.find((s) => s.project === "wonder-man")!.nextSeason?.status).toBe("cancelled");
  });

  it("catalogues episodes and orders them by release", () => {
    const rows = episodeTimeline(data, TODAY);
    expect(rows.length).toBeGreaterThan(650);
    for (let i = 1; i < rows.length; i++)
      if (rows[i].episode.date && rows[i - 1].episode.date)
        expect(rows[i].episode.date! >= rows[i - 1].episode.date!).toBe(true);
    expect(data.seasons.find((s) => s.project === "x-men-97" && s.season === 1)!.episodes).toHaveLength(10);
  });

  it("logs every audit change with a previous and new value", () => {
    const audit = data.history.filter((h) => h.origin === "research-audit");
    expect(audit.length).toBeGreaterThan(100);
    const runtime = audit.find((h) => h.ref === "thor" && h.field === "runtime")!;
    expect(runtime).toMatchObject({ previous: "115 min", next: "114 min" });
    expect(runtime.source).toMatch(/wikipedia\.org/);
  });
});
