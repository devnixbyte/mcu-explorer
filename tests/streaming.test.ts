import { describe, expect, it } from "vitest";
import streamingJson from "../data/streaming.json";
import { rawData } from "../src/lib/raw";
import { buildDataset, type HistoryEntry, type Project, type ReviewFile } from "../src/lib/schema";
import { answerFor, streamingFileSchema, type ProjectStreaming, type StreamingFile, type StreamingRecord } from "../src/lib/streaming/schema";
import { syncStreaming, type Fetcher } from "../src/lib/streaming/sync";

const data = buildDataset(rawData);
const file = streamingFileSchema.parse(streamingJson);
const providers = file.providers;

const rec = (over: Partial<StreamingRecord>): StreamingRecord => ({
  id: "x",
  project: "iron-man",
  provider: "netflix",
  country: null,
  type: null,
  url: "https://www.netflix.com/title/1",
  urlKind: "direct",
  status: "listed",
  verification: "listed",
  source: "wikidata",
  sourceUrl: "https://www.wikidata.org/wiki/Q1",
  checked: "2026-12-03",
  ...over,
});

describe("streaming database", () => {
  it("validates, and every record points at a real project and provider", () => {
    const ids = new Set(data.projects.map((p) => p.id));
    const prov = new Set(providers.map((p) => p.id));
    const regions = new Set(file.regions.map(([c]) => c));
    expect(regions.has(file.defaultRegion)).toBe(true);
    expect(file.defaultRegion).toBe("IN");
    expect(new Set(file.regions.map(([c]) => c)).size).toBe(file.regions.length);
    for (const r of file.records) {
      expect(ids.has(r.project), r.id).toBe(true);
      expect(prov.has(r.provider), r.id).toBe(true);
      expect(r.url.startsWith("https://"), r.id).toBe(true);
      if (r.country) expect(regions.has(r.country), r.id).toBe(true);
    }
    for (const c of file.regionChecks) expect(ids.has(c.project)).toBe(true);
    expect(new Set(file.records.map((r) => r.id)).size).toBe(file.records.length);
  });

  it("only lists released projects, with a direct link on the service's own site", () => {
    const hosts: Record<string, RegExp> = {
      jiohotstar: /hotstar\.com$/,
      "disney-plus": /disneyplus\.com$/,
      netflix: /netflix\.com$/,
      "prime-video": /(primevideo|amazon)\.com$/,
      "apple-tv": /tv\.apple\.com$/,
      "google-play": /play\.google\.com$/,
      hulu: /hulu\.com$/,
      max: /hbomax\.com$/,
      sonyliv: /sonyliv\.com$/,
    };
    const out = new Set(data.projects.filter((p) => ["released", "completed", "ongoing"].includes(p.status)).map((p) => p.id));
    for (const r of file.records.filter((x) => x.source === "wikidata")) {
      expect(out.has(r.project), r.id).toBe(true);
      expect(r.status).toBe("listed");
      expect(r.country).toBeNull();
      expect(new URL(r.url).hostname, r.id).toMatch(hosts[r.provider]);
    }
  });

  it("never marks a listing as verified availability", () => {
    for (const r of file.records) if (r.verification === "verified") expect(r.country, r.id).not.toBeNull();
  });
});

describe("where to watch, per region", () => {
  const listings: ProjectStreaming = {
    records: [
      rec({ id: "a", provider: "jiohotstar", url: "https://www.hotstar.com/in/1" }),
      rec({ id: "b", provider: "disney-plus", url: "https://www.disneyplus.com/browse/entity-1" }),
      rec({ id: "c", provider: "netflix" }),
      rec({ id: "d", provider: "apple-tv", url: "https://tv.apple.com/movie/x", linkCheck: { status: "broken", checked: "2026-12-03" } }),
      rec({ id: "e", provider: "prime-video", url: "https://www.primevideo.com/detail/X", linkCheck: { status: "missing", checked: "2026-12-03" } }),
    ],
    regionChecks: [],
  };

  it("says nothing about availability for a project that is not out", () => {
    expect(answerFor(listings, providers, "IN", false)).toEqual({ state: "unreleased" });
  });

  it("shows only services that operate in the region, and never a dead link", () => {
    const inIndia = answerFor(listings, providers, "IN", true);
    expect(inIndia.state).toBe("unknown");
    const names = (a: ReturnType<typeof answerFor>) => (a.state === "unknown" ? a.listed.map((r) => r.provider) : []);
    expect(names(inIndia)).toEqual(["jiohotstar", "netflix"]); // no Disney+ in India; Apple link is dead; Prime not found (no country given)
    expect(names(answerFor(listings, providers, "US", true))).toEqual(["disney-plus", "netflix"]); // no JioHotstar outside India
  });

  it("uses regional catalogue data when present, grouped by subscription, rent and buy", () => {
    const regional: ProjectStreaming = {
      records: [
        ...listings.records,
        rec({ id: "r1", provider: "jiohotstar", country: "IN", type: "subscription", status: "available", verification: "verified", source: "tmdb" }),
        rec({ id: "r2", provider: "apple-tv", country: "IN", type: "rent", status: "available", verification: "verified", source: "tmdb" }),
        rec({ id: "r3", provider: "apple-tv", country: "IN", type: "buy", status: "available", verification: "verified", source: "tmdb" }),
        rec({ id: "r4", provider: "netflix", country: "IN", type: "subscription", status: "available", verification: "needs-review", source: "tmdb" }),
      ],
      regionChecks: [{ project: "iron-man", country: "IN", source: "tmdb", checked: "2026-12-03" }],
    };
    const a = answerFor(regional, providers, "IN", true);
    expect(a.state).toBe("verified");
    if (a.state !== "verified") return;
    expect(a.groups.map((g) => [g.type, g.records.map((r) => r.id)])).toEqual([
      ["subscription", ["r1"]], // the needs-review record is not shown as available
      ["rent", ["r2"]],
      ["buy", ["r3"]],
    ]);
  });

  it("reports 'not available' when the region was checked and lists nothing, without listing links beside it", () => {
    const checked: ProjectStreaming = { records: listings.records, regionChecks: [{ project: "iron-man", country: "GB", source: "tmdb", checked: "2026-12-03" }] };
    expect(answerFor(checked, providers, "GB", true)).toEqual({ state: "not-available", checked: "2026-12-03" });
  });

  it("falls back to 'no verified availability' when nothing at all is known", () => {
    expect(answerFor({ records: [], regionChecks: [] }, providers, "IN", true)).toEqual({ state: "unknown", listed: [] });
  });
});

describe("streaming sync", () => {
  const project = { ...data.projects.find((p) => p.id === "iron-man")! } as Project;
  const base: StreamingFile = { ...file, titles: {}, records: [], regionChecks: [] };
  const review: ReviewFile = { conflicts: [], candidates: [], unverified: [], dismissed: [] } as unknown as ReviewFile;
  const resp = (status: number, url: string, body: unknown = null) =>
    ({ status, ok: status >= 200 && status < 300, url, json: async () => body }) as unknown as Response;
  const json = (v: unknown) => resp(200, "", v);

  const wiki = (claims: Record<string, string>): Fetcher => async (url) => {
    if (url.includes("en.wikipedia.org"))
      return json({ query: { pages: { "1": { title: project.wikipedia, pageprops: { wikibase_item: "Q192724" } } } } });
    if (url.includes("wikidata.org"))
      return json({
        entities: {
          Q192724: { claims: Object.fromEntries(Object.entries(claims).map(([p, v]) => [p, [{ rank: "normal", mainsnak: { datavalue: { value: v } } }]])) },
        },
      });
    if (url.includes("themoviedb.org"))
      return json({ results: { IN: { link: "https://www.themoviedb.org/movie/1726/watch?locale=IN", flatrate: [{ provider_name: "JioHotstar" }], rent: [{ provider_name: "Apple TV" }] } } });
    throw new Error(`unexpected ${url}`);
  };
  const opts = { today: "2026-12-03", now: "2026-12-03T10:00:00Z" };

  it("imports direct title links from Wikidata as listings, with one summary history entry", async () => {
    const res = await syncStreaming([project], base, [], review, { ...opts, fetcher: wiki({ P11049: "1660000038", P1874: "70080038", P4947: "1726" }) });
    expect(res.file.records.map((r) => [r.provider, r.url, r.verification])).toEqual([
      ["jiohotstar", "https://www.hotstar.com/in/1660000038", "listed"],
      ["netflix", "https://www.netflix.com/title/70080038", "listed"],
    ]);
    expect(res.file.titles["iron-man"]).toMatchObject({ wikidata: "Q192724", tmdb: "movie/1726" });
    expect(res.history.filter((h) => h.entity === "availability")).toHaveLength(1);
    expect(res.summary.tmdb).toBe(false);
  });

  it("adds verified regional records only from the licensed catalogue, preferring the direct link", async () => {
    const res = await syncStreaming([project], base, [], review, { ...opts, tmdbKey: "k", fetcher: wiki({ P11049: "1660000038", P4947: "1726" }) });
    const regional = res.file.records.filter((r) => r.country === "IN");
    expect(regional.map((r) => [r.provider, r.type, r.urlKind])).toEqual([
      ["apple-tv", "rent", "aggregator"], // no Apple TV listing: the title's watch page on the source
      ["jiohotstar", "subscription", "direct"],
    ]);
    expect(regional.every((r) => r.verification === "verified")).toBe(true);
    expect(res.file.regionChecks.filter((c) => c.country === "US")).toHaveLength(1); // checked, nothing there
  });

  it("keeps a listing that disappears, marks it for review and queues it, instead of deleting it", async () => {
    const first = await syncStreaming([project], base, [], review, { ...opts, fetcher: wiki({ P1874: "70080038" }) });
    const second = await syncStreaming([project], first.file, first.history as HistoryEntry[], first.review, { ...opts, today: "2026-12-04", fetcher: wiki({}) });
    const kept = second.file.records.find((r) => r.provider === "netflix")!;
    expect(kept.verification).toBe("needs-review");
    expect(second.review.unverified.some((u) => u.ref === "iron-man" && /netflix/.test(u.claim))).toBe(true);
    expect(second.history.some((h) => h.kind === "flagged" && h.ref === "iron-man")).toBe(true);
  });

  it("link check: a 404 hides the link only for the checking country; a redirect elsewhere is only 'unverifiable'", async () => {
    const pages: Fetcher = async (url, init) => {
      if (url.startsWith("https://www.netflix.com/")) return resp(404, url);
      if (url.startsWith("https://www.disneyplus.com/")) return resp(200, "https://www.hotstar.com/in");
      return wiki({ P1874: "1", P13902: "entity-1" })(url, init);
    };
    const res = await syncStreaming([project], base, [], review, { ...opts, fetcher: pages, checkLinks: true, checkFrom: "IN" });
    const by = Object.fromEntries(res.file.records.map((r) => [r.provider, [r.linkCheck?.status, r.linkCheck?.from]]));
    expect(by).toEqual({ "disney-plus": ["unverifiable", undefined], netflix: ["missing", "IN"] });
    expect(res.summary.brokenLinks).toBe(1);
    expect(res.review.unverified.some((u) => /netflix/.test(u.claim))).toBe(true);
    const shown = (region: string) => {
      const a = answerFor({ records: res.file.records, regionChecks: [] }, providers, region, true);
      return a.state === "unknown" ? a.listed.map((r) => r.provider) : [];
    };
    expect(shown("IN")).not.toContain("netflix"); // not found from India
    expect(shown("US")).toContain("netflix"); // says nothing about the US
  });
});
