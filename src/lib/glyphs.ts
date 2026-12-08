/**
 * Small line-art symbols for each universe, drawn as SVG data URIs so the graph canvas can paint
 * them as node images. Used for the icon view and whenever a poster is unavailable.
 * They are generic symbols, not studio logos.
 */

type Draw = (color: string) => string;

function spiderWeb(): string {
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return `M12 12L${(12 + Math.cos(a) * 10).toFixed(2)} ${(12 + Math.sin(a) * 10).toFixed(2)}`;
  }).join("");
  const ring = (r: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return `${i ? "L" : "M"}${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`;
    }).join("") + "Z";
  return `<path d="${spokes}"/><path d="${ring(4)}${ring(7.5)}" stroke-width="1.4"/>`;
}

const shield: Draw = () =>
  '<path d="M12 2.5 4.5 5.5v6c0 4.6 3.2 8.4 7.5 10 4.3-1.6 7.5-5.4 7.5-10v-6z"/><path d="m12 7.6 1.3 2.7 3 .4-2.2 2 .6 2.9L12 14.2l-2.7 1.4.6-2.9-2.2-2 3-.4z"/>';
const hourglass: Draw = () =>
  '<path d="M6 2.5h12M6 21.5h12M7.5 2.5c0 5 9 6.2 9 9.5s-9 4.5-9 9.5M16.5 2.5c0 5-9 6.2-9 9.5s9 4.5 9 9.5"/>';
const eye: Draw = () => '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3.2"/>';
const four: Draw = (c) =>
  `<circle cx="12" cy="12" r="9.5"/><text x="12" y="16.6" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="13" fill="${c}" stroke="none">4</text>`;
const ex: Draw = () => '<path d="M5.5 4.5 18.5 19.5M18.5 4.5 5.5 19.5" stroke-width="3.2"/>';
const exRing: Draw = () => '<circle cx="12" cy="12" r="10"/><path d="M7.5 7l9 10M16.5 7l-9 10" stroke-width="2.6"/>';
const tv: Draw = () => '<rect x="2.5" y="7" width="19" height="13.5" rx="2"/><path d="m8 2.5 4 4.5 4-4.5"/>';
const film: Draw = () =>
  '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7.5 3v18M16.5 3v18M3 7.5h4.5M3 12h18M3 16.5h4.5M16.5 7.5H21M16.5 16.5H21"/>';
const person: Draw = () => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>';

const BY_UNIVERSE: Record<string, Draw> = {
  "earth-616": shield,
  tva: hourglass,
  "what-if": eye,
  "earth-828": four,
  "earth-10005": ex,
  "x-men-animated": exRing,
  raimi: spiderWeb,
  webb: spiderWeb,
  ssu: spiderWeb,
  "spider-verse": spiderWeb,
  yfnsm: spiderWeb,
  "marvel-tv": tv,
  legacy: film,
};

const cache = new Map<string, string>();

function encode(inner: string, color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Symbol for a universe, drawn in the given colour. Unknown universes get the film symbol. */
export function universeGlyph(universe: string, color: string): string {
  const key = `${universe}|${color}`;
  let uri = cache.get(key);
  if (!uri) {
    uri = encode((BY_UNIVERSE[universe] ?? film)(color), color);
    cache.set(key, uri);
  }
  return uri;
}

export function characterGlyph(color: string): string {
  const key = `person|${color}`;
  let uri = cache.get(key);
  if (!uri) {
    uri = encode(person(color), color);
    cache.set(key, uri);
  }
  return uri;
}
