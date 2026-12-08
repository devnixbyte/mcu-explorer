import { mkdtempSync, readFileSync, cpSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runSync } from "../src/lib/sync/pipeline";
import { jsonStorage, refresh } from "../src/lib/sync/storage";
import type { WikiPage } from "../src/lib/sync/wiki";
import { rawData } from "../src/lib/raw";
import type { RawData } from "../src/lib/schema";

/** Offline: reference pages are faked, so these tests are deterministic. */
const page = (title: string, wikitext: string | null): WikiPage => ({
  requested: title,
  title,
  url: `https://en.wikipedia.org/wiki/${title.replace(/ /g, "_")}`,
  wikitext,
  revisionTimestamp: "2026-11-14T00:00:00Z",
});
const ep = (n: number, title: string, date: string) =>
  `{{Episode list |EpisodeNumber=${n} |EpisodeNumber2=${n} |Title=${title} |OriginalAirDate={{Start date|${date.replaceAll("-", "|")}}}}}`;

/** A minimal dataset: one dated film, one series mid-season. */
function fixture(): RawData {
  const raw = structuredClone(rawData) as unknown as {
    projects: Record<string, unknown>[];
    seasons: Record<string, unknown>[];
    [k: string]: unknown;
  };
  raw.seasons = raw.seasons.filter((s) => s.project === "visionquest").map((s) => ({ ...s, episodes: [] }));
  raw.projects = raw.projects.map((p) => (p.id === "visionquest" ? { ...p, status: "upcoming", release: null } : p));
  // An unreleased project needs an upcoming entry to be valid.
  const upcoming = raw.upcoming as { entries: Record<string, unknown>[] };
  upcoming.entries.push({
    project: "visionquest",
    dateStatus: "undated",
    production: "In production.",
    promo: [],
    confirmedCast: [],
    reported: [],
    rumors: [],
    sources: ["visionquest-wiki"],
  });
  raw.history = [];
  raw.review = { conflicts: [], candidates: [], unverified: [], dismissed: [] };
  return raw as unknown as RawData;
}

const fetcher = (pages: Record<string, string | null>) => async (titles: string[]) =>
  new Map(titles.map((t) => [t, page(t, t in pages ? pages[t] : null)]));
const noCategories = async () => [] as string[];

describe("refresh pipeline", () => {
  const vq = `{{Infobox television | num_episodes = 8 | first_aired = {{Start date|2026|10|13}} }}
${ep(1, "No Strings", "2026-10-13")}${ep(2, "Theseus", "2026-10-13")}${ep(3, "Reboot", "2026-10-20")}${ep(4, "Malware", "2026-10-20")}
${ep(5, "Firewall", "2026-10-27")}${ep(6, "Deadlock", "2026-10-27")}${ep(7, "Immolation", "2026-11-03")}${ep(8, "Forever", "2026-11-10")}`;

  it("imports episodes and moves a series to ongoing, then completed, as episodes air", async () => {
    const mid = await runSync(fixture(), {
      today: "2026-10-21",
      now: "2026-10-21T06:00:00Z",
      fetcher: fetcher({ VisionQuest: vq }),
      categories: noCategories,
    });
    const p = (mid.data.projects as { id: string; status: string; release: string }[]).find(
      (x) => x.id === "visionquest",
    )!;
    expect(p.status).toBe("ongoing");
    expect(p.release).toBe("2026-10-13");
    const end = await runSync(mid.data, {
      today: "2026-11-14",
      now: "2026-11-14T06:00:00Z",
      fetcher: fetcher({ VisionQuest: vq }),
      categories: noCategories,
    });
    const q = (end.data.projects as { id: string; status: string }[]).find((x) => x.id === "visionquest")!;
    expect(q.status).toBe("completed");
    expect(end.changes.some((c) => c.kind === "completed" && c.ref === "visionquest")).toBe(true);
  });

  it("moves a dated film to released once its date passes, and logs it", async () => {
    const res = await runSync(fixture(), { today: "2026-12-19", fetcher: fetcher({}), categories: noCategories });
    const doom = (res.data.projects as { id: string; status: string }[]).find((x) => x.id === "avengers-doomsday")!;
    expect(doom.status).toBe("released");
    expect(res.changes.find((c) => c.ref === "avengers-doomsday")).toMatchObject({
      kind: "released",
      previous: "upcoming",
    });
  });

  it("never overwrites a curated date with the reference; it flags a conflict instead", async () => {
    const res = await runSync(fixture(), {
      today: "2026-11-14",
      fetcher: fetcher({ "Avengers: Doomsday": "{{Infobox film | released = {{Film date|2027|05|07}} }}" }),
      categories: noCategories,
    });
    const doom = (res.data.projects as { id: string; release: string }[]).find((x) => x.id === "avengers-doomsday")!;
    expect(doom.release).toBe("2026-12-18");
    const review = res.data.review as { conflicts: { ref: string; field: string; proposed: unknown }[] };
    expect(review.conflicts).toContainEqual(
      expect.objectContaining({ ref: "avengers-doomsday", field: "release", proposed: "2027-05-07" }),
    );
  });

  it("records changed episode titles with previous and new values", async () => {
    const first = await runSync(fixture(), {
      today: "2026-11-14",
      fetcher: fetcher({ VisionQuest: vq }),
      categories: noCategories,
    });
    const renamed = vq.replace("Title=Forever", "Title=Forever and Ever");
    const second = await runSync(first.data, {
      today: "2026-11-14",
      fetcher: fetcher({ VisionQuest: renamed }),
      categories: noCategories,
    });
    expect(second.changes).toContainEqual(
      expect.objectContaining({
        entity: "episode",
        ref: "visionquest#1.8",
        field: "title",
        previous: "Forever",
        next: "Forever and Ever",
      }),
    );
  });

  it("keeps episodes when the reference loses them, and flags it", async () => {
    const first = await runSync(fixture(), {
      today: "2026-11-14",
      fetcher: fetcher({ VisionQuest: vq }),
      categories: noCategories,
    });
    const second = await runSync(first.data, {
      today: "2026-11-14",
      fetcher: fetcher({ VisionQuest: null }),
      categories: noCategories,
    });
    const s = (second.data.seasons as { project: string; episodes: unknown[] }[]).find(
      (x) => x.project === "visionquest",
    )!;
    expect(s.episodes).toHaveLength(8);
    expect(
      (second.data.review as { conflicts: { ref: string }[] }).conflicts.some((c) => c.ref === "visionquest#1"),
    ).toBe(true);
  });

  it("queues titles the reference lists but the database lacks", async () => {
    const res = await runSync(fixture(), {
      today: "2026-11-14",
      fetcher: fetcher({}),
      categories: async () => [
        "Iron Man (2008 film)",
        "A Brand New Marvel Show",
        "List of Marvel Cinematic Universe films",
      ],
    });
    const review = res.data.review as { candidates: { title: string }[] };
    expect(review.candidates.map((c) => c.title)).toEqual(["A Brand New Marvel Show"]);
  });

  it("leaves stored data untouched when a refresh fails", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "mcu-sync-"));
    cpSync(path.join(process.cwd(), "data"), dir, { recursive: true });
    const before = readFileSync(path.join(dir, "seasons.json"), "utf8");
    const res = await refresh(jsonStorage(dir), {
      fetcher: async () => {
        throw new Error("network down");
      },
    });
    expect(res.ok).toBe(false);
    expect(readFileSync(path.join(dir, "seasons.json"), "utf8")).toBe(before);
    const state = JSON.parse(readFileSync(path.join(dir, "sync-state.json"), "utf8"));
    expect(state).toMatchObject({ ok: false, error: "network down" });
  });
});
