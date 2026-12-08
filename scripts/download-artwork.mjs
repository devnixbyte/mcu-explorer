/**
 * Step 2 of `pnpm artwork`: stores a local copy of every image in data/artwork.json, so the site
 * serves its own files instead of hot-linking (Wikimedia rate-limits bursts of requests).
 *
 *  - Posters (and season posters) are kept at their source size: never upscaled, never stretched.
 *    WebP at high quality. The site frames them at 2:3 with object-fit, so nothing is distorted.
 *  - Title cards (landscape logos) are stored whole; they are shown uncropped.
 *  - Thumbnails (96 px, for the Universe map) are made from the stored image: a top crop for
 *    posters, the whole image fitted on a dark square for title cards.
 *  - Backdrops (TMDB, when available) are stored at up to 1280 px wide.
 * A file is downloaded once; it is fetched again only when its source URL changes. Files for
 * projects that no longer have artwork are removed, so stale or wrong images cannot linger.
 * Run with: pnpm artwork
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const root = new URL("..", import.meta.url).pathname;
const file = `${root}data/artwork.json`;
const art = JSON.parse(readFileSync(file, "utf8"));
const UA = { "User-Agent": "mcu-explorer-artwork-script/1.0 (fan project)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

async function fetchImage(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}`);
    const wait = Number(res.headers.get("retry-after")) || 5 * (attempt + 1);
    console.error(`  ${res.status}, waiting ${wait}s`);
    await sleep(wait * 1000);
  }
  throw new Error("gave up after retries");
}

for (const d of ["posters", "backdrops", "people", "thumbs/posters", "thumbs/people"]) mkdirSync(`${root}public/artwork/${d}`, { recursive: true });

let downloaded = 0;
let failed = 0;
const BG = { r: 11, g: 11, b: 15, alpha: 1 };

async function storeProject(id, r) {
  const src = `/artwork/posters/${id}.webp`;
  const thumb = `/artwork/thumbs/posters/${id}.webp`;
  // Already stored from this exact source.
  if (r.src === src && r.storedFrom === r.url && existsSync(`${root}public${src}`) && existsSync(`${root}public${thumb}`)) return;
  try {
    const buf = await fetchImage(r.url);
    const img = sharp(buf);
    const meta = await img.metadata();
    // Never enlarge: cap posters at 1200 px tall and title cards at 900 px wide, at their own size below that.
    const resized = r.kind === "title-card" ? img.resize({ width: Math.min(meta.width, 900), withoutEnlargement: true }) : img.resize({ height: Math.min(meta.height, 1200), withoutEnlargement: true });
    const out = await resized.webp({ quality: 88 }).toBuffer({ resolveWithObject: true });
    writeFileSync(`${root}public${src}`, out.data);
    const t =
      r.kind === "title-card"
        ? sharp(out.data).resize(96, 96, { fit: "contain", background: BG })
        : sharp(out.data).resize(96, 96, { fit: "cover", position: "top" });
    await t.webp({ quality: 80 }).toFile(`${root}public${thumb}`);
    Object.assign(r, { src, thumb, width: out.info.width, height: out.info.height, storedFrom: r.url });
    downloaded++;
    console.log(`ok   ${id} ${out.info.width}×${out.info.height}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${id}: ${e.message}`);
    for (const k of ["src", "thumb", "width", "height", "storedFrom"]) delete r[k];
  }
  await sleep(600);
}

async function storeBackdrop(id, b) {
  const src = `/artwork/backdrops/${id}.webp`;
  if (b.src === src && b.storedFrom === b.url && existsSync(`${root}public${src}`)) return;
  try {
    const out = await sharp(await fetchImage(b.url)).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    writeFileSync(`${root}public${src}`, out.data);
    Object.assign(b, { src, width: out.info.width, height: out.info.height, storedFrom: b.url });
    downloaded++;
  } catch (e) {
    failed++;
    console.log(`FAIL backdrop ${id}: ${e.message}`);
  }
  await sleep(300);
}

for (const [id, r] of Object.entries(art.projects)) {
  if (r.status === "missing" || !r.url) {
    for (const k of ["src", "thumb", "width", "height", "storedFrom"]) delete r[k];
  } else await storeProject(id, r);
  if (r.backdrop?.url) await storeBackdrop(id, r.backdrop);
}

// Portraits: unchanged format (200 px square) plus their 96 px map thumbnails.
for (const [actor, entry] of Object.entries(art.portraits)) {
  const name = slug(actor);
  const rel = `/artwork/people/${name}.webp`;
  try {
    if (!existsSync(`${root}public${rel}`)) {
      await sharp(await fetchImage(entry.url)).resize(200, 200, { fit: "cover", position: "top" }).webp({ quality: 80 }).toFile(`${root}public${rel}`);
      downloaded++;
      await sleep(600);
    }
    entry.src = rel;
    const thumb = `/artwork/thumbs/people/${name}.webp`;
    if (!existsSync(`${root}public${thumb}`)) await sharp(`${root}public${rel}`).resize(96, 96, { fit: "cover", position: "top" }).webp({ quality: 75 }).toFile(`${root}public${thumb}`);
    entry.thumb = thumb;
  } catch (e) {
    failed++;
    console.log(`FAIL portrait ${actor}: ${e.message}`);
  }
}

// Remove files no record points at (wrong or retired artwork).
const keep = new Set(
  [
    ...Object.values(art.projects).flatMap((r) => [r.src, r.thumb, r.backdrop?.src]),
    ...Object.values(art.portraits).flatMap((p) => [p.src, p.thumb]),
  ].filter(Boolean),
);
let removed = 0;
for (const d of ["posters", "backdrops", "thumbs/posters"])
  for (const f of readdirSync(`${root}public/artwork/${d}`)) {
    if (keep.has(`/artwork/${d}/${f}`)) continue;
    unlinkSync(`${root}public/artwork/${d}/${f}`);
    removed++;
  }

writeFileSync(file, JSON.stringify(art, null, 1) + "\n");

// The browser gets a slim manifest (paths, sizes, kind, status); sources and licences stay in
// data/artwork.json. Every component reads artwork through src/lib/artwork.ts.
const manifest = { projects: {}, portraits: {} };
for (const [id, r] of Object.entries(art.projects)) {
  if (!r.src) {
    manifest.projects[id] = { status: "missing", unreleased: /^No official poster released yet/.test(r.reason ?? "") };
    continue;
  }
  manifest.projects[id] = {
    status: r.status,
    kind: r.kind,
    src: r.src,
    thumb: r.thumb,
    alt: r.url,
    width: r.width,
    height: r.height,
    ...(r.backdrop?.src ? { backdrop: r.backdrop.src } : {}),
  };
}
for (const [actor, p] of Object.entries(art.portraits)) if (p.src) manifest.portraits[actor] = { src: p.src, thumb: p.thumb };
writeFileSync(`${root}src/lib/artwork-manifest.json`, JSON.stringify(manifest) + "\n");

console.log(`\ndownloaded ${downloaded}, failed ${failed}, removed ${removed} stale files`);
if (failed) process.exitCode = 1;
