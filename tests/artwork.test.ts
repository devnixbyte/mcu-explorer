import { describe, expect, it } from "vitest";
import { validate } from "../scripts/validate-artwork.mjs";
import { isTitleCard, missingArtworkLabel, posterSources, posterSrc, projectArtwork } from "../src/lib/artwork";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";

const data = buildDataset(rawData);

describe("artwork library", () => {
  it("validates: files, sizes, shapes, duplicates, mapping and reviews", async () => {
    const { errors } = await validate();
    expect(errors).toEqual([]);
  }, 60_000);

  it("covers every project, and never reuses one project's artwork for another", () => {
    const seen = new Map<string, string>();
    for (const p of data.projects) {
      const a = projectArtwork(p.id);
      expect(a, p.id).not.toBeNull();
      if (!a!.src) continue;
      expect(seen.has(a!.src), `${p.id} shares ${a!.src} with ${seen.get(a!.src)}`).toBe(false);
      seen.set(a!.src, p.id);
    }
  });

  it("keeps commonly confused projects on their own artwork", () => {
    for (const [a, b] of [
      ["the-avengers", "endgame"],
      ["the-wolverine", "logan"],
      ["deadpool", "deadpool-2"],
      ["x-men-first-class", "days-of-future-past"],
      ["agent-carter-one-shot", "agent-carter"],
      ["daredevil-born-again", "daredevil-born-again-s3"],
      ["your-friendly-neighborhood-spider-man", "yfnsm-season-2"],
    ]) {
      expect(posterSrc(a), a).toBeTruthy();
      expect(posterSrc(a)).not.toBe(posterSrc(b));
    }
  });

  it("offers fallbacks in order and an honest placeholder label", () => {
    const s = posterSources("x2");
    expect(s[0]).toBe(posterSrc("x2"));
    expect(s.at(-1)).toMatch(/^https:\/\/upload\.wikimedia\.org\//);
    expect(posterSources("the-consultant")).toEqual([]);
    expect(missingArtworkLabel("the-consultant")).toBe("Artwork unavailable");
    expect(missingArtworkLabel("x-men-mcu")).toBe("No official poster yet");
    expect(isTitleCard("helstrom")).toBe(true);
    // Series whose Wikipedia article only has a title card use Marvel.com's official poster.
    expect(isTitleCard("wandavision")).toBe(false);
    expect(isTitleCard("loki")).toBe(false);
  });
});
