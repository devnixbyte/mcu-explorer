import { z } from "zod";
import file from "../../data/spider-verse-earths.json";

/** An Earth the Spider-Verse films visit or name (not a universe record: no projects of its own). */
export const spiderVerseEarthSchema = z.object({
  number: z.string().regex(/^Earth-[0-9A-Z]+$/),
  /** The world's own name, when the films give one (e.g. Nueva York). */
  world: z.string().nullable(),
  /** Who comes from it. */
  who: z.string(),
  /** Projects it appears in or is named in. */
  films: z.array(z.string()).min(1),
  note: z.string(),
  /** Source id stating the number. */
  source: z.string(),
  verification: z.enum(["inspected", "corroborated"]),
  /** A picture from the films (stored locally), checked by eye. */
  image: z
    .object({
      src: z.string(),
      file: z.string(),
      page: z.string().url(),
      width: z.number(),
      height: z.number(),
      kind: z.enum(["character", "title-card"]),
      license: z.string(),
      verified: z.string(),
      check: z.string(),
    })
    .optional(),
  checked: z.string(),
});
export type SpiderVerseEarth = z.infer<typeof spiderVerseEarthSchema>;

export const SPIDER_VERSE_EARTHS: SpiderVerseEarth[] = z.object({ earths: z.array(spiderVerseEarthSchema) }).parse(file).earths;
