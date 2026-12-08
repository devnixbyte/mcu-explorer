import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOKEN_VARS, TOKENS } from "../src/lib/design-tokens";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const root = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
const cssVar = (name: string) => root.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim().toLowerCase();

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex: string) => {
  const [r, g, b] = hex.replace("#", "").match(/../g)!.map((x) => lin(parseInt(x, 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("design tokens", () => {
  it("the canvas copy matches the CSS tokens", () => {
    for (const [key, name] of Object.entries(TOKEN_VARS)) expect(cssVar(name), name).toBe(TOKENS[key as keyof typeof TOKENS]);
  });

  it("text tokens stay readable on every surface (WCAG AA)", () => {
    for (const bg of [TOKENS.bg, TOKENS.bgRaised, TOKENS.surface]) {
      expect(contrast(TOKENS.text, bg)).toBeGreaterThanOrEqual(7);
      expect(contrast(TOKENS.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(TOKENS.textDim, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("every universe colour is distinct and readable as a label on the page background", () => {
    const data = buildDataset(rawData);
    const universes = data.universes.filter((u) => u.role !== "franchise");
    for (const u of universes) expect(contrast(u.color, TOKENS.bg), u.id).toBeGreaterThanOrEqual(4.5);
    // Distinct colours, except a period of a universe may share its parent's family.
    const seen = new Map<string, string>();
    for (const u of universes) {
      expect(seen.has(u.color.toLowerCase()), `${u.id} shares ${u.color} with ${seen.get(u.color.toLowerCase())}`).toBe(false);
      seen.set(u.color.toLowerCase(), u.id);
    }
  });
});
