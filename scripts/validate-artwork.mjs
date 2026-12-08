/**
 * Step 3 of `pnpm artwork`: validates the artwork library and writes docs/artwork-audit.md.
 *   node scripts/validate-artwork.mjs            local checks (files, sizes, shapes, duplicates, mapping, reviews)
 *   node scripts/validate-artwork.mjs --remote   also checks every original source URL still responds
 * Exits non-zero when anything is wrong. HTTP 200 alone never counts as verification: "verified"
 * requires a review of that exact image in data/artwork-review.json.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const root = new URL("..", import.meta.url).pathname;
const read = (f) => JSON.parse(readFileSync(`${root}${f}`, "utf8"));

export async function validate({ remote = false } = {}) {
  const art = read("data/artwork.json");
  const review = read("data/artwork-review.json");
  const manifest = read("src/lib/artwork-manifest.json");
  const projects = ["mcu-films", "mcu-series", "legacy", "upcoming"].flatMap((f) => read(`data/projects/${f}.json`));
  const errors = [];
  const warnings = [];
  const rows = [];
  const err = (id, m) => errors.push(`${id}: ${m}`);

  const ids = new Set(projects.map((p) => p.id));
  for (const id of Object.keys(art.projects)) if (!ids.has(id)) err(id, "artwork record for a project that does not exist");

  const seen = { src: new Map(), url: new Map(), file: new Map() };
  for (const p of projects) {
    const r = art.projects[p.id];
    if (!r) {
      err(p.id, "no artwork record");
      continue;
    }
    if (r.title !== p.title) err(p.id, `record title "${r.title}" does not match project title "${p.title}"`);
    if (JSON.stringify(manifest.projects[p.id]?.status) !== JSON.stringify(r.src ? r.status : "missing")) err(p.id, "browser manifest is out of date (run pnpm artwork)");
    if (r.status === "missing") {
      if (!r.reason) err(p.id, "missing artwork without a stated reason");
      if (r.src) err(p.id, "marked missing but still has an image");
      rows.push({ p, r });
      continue;
    }
    for (const k of ["src", "url"]) {
      if (!r[k]) err(p.id, `no ${k}`);
      else if (seen[k].has(r[k])) err(p.id, `duplicate ${k}: also used by ${seen[k].get(r[k])}`);
      else seen[k].set(r[k], p.id);
    }
    if (r.file) {
      if (seen.file.has(r.file)) err(p.id, `duplicate source file: also used by ${seen.file.get(r.file)}`);
      else seen.file.set(r.file, p.id);
    }
    // Mapping: Wikipedia artwork must come from this project's own article (or its season 1 article).
    if (r.source === "wikipedia") {
      const own = p.wikipedia?.replace(/\s*\(.*\)$/, "");
      const ok = r.page === p.wikipedia || (r.kind === "season-poster" && r.page.startsWith(own ?? "\u0000") && /season 1$/.test(r.page)) || r.page?.replace(/\s*\(.*\)$/, "") === own;
      if (!ok) err(p.id, `artwork page "${r.page}" is not this project's article "${p.wikipedia}"`);
    }
    // Verification must trace to a review of this exact image.
    const rev = review.projects[p.id];
    if (r.status === "verified" && (!rev || rev.verdict !== "verified" || rev.url !== r.url)) err(p.id, "marked verified without a review of this exact image");
    if (r.status === "unverified") warnings.push(`${p.id}: artwork not yet reviewed`);
    // Files, sizes and shapes.
    const file = `${root}public${r.src}`;
    const thumb = `${root}public${r.thumb}`;
    if (!existsSync(file)) err(p.id, `local file missing: ${r.src}`);
    else {
      const m = await sharp(file).metadata();
      if (m.width !== r.width || m.height !== r.height) err(p.id, `recorded size ${r.width}×${r.height} but file is ${m.width}×${m.height}`);
      const ratio = m.height / m.width;
      // Title cards are landscape, except Marvel.com's official logo cards, which are 2:3 like a poster.
      const landscape = r.kind === "title-card" && r.source !== "marvel";
      if (landscape ? ratio >= 1 : ratio < 1.25 || ratio > 1.6) err(p.id, `${r.kind} has the wrong shape (${m.width}×${m.height})`);
      if (r.originalWidth && m.width > r.originalWidth) err(p.id, "stored larger than its source (upscaled)");
      if (m.height < 300 && r.kind !== "title-card") warnings.push(`${p.id}: low resolution (${m.width}×${m.height}); the source offers no larger image`);
    }
    if (!existsSync(thumb)) err(p.id, `thumbnail missing: ${r.thumb}`);
    else {
      const m = await sharp(thumb).metadata();
      if (m.width !== 96 || m.height !== 96) err(p.id, `thumbnail is ${m.width}×${m.height}, expected 96×96`);
    }
    if (remote && r.url) {
      try {
        const res = await fetch(r.url, { method: "HEAD", headers: { "User-Agent": "mcu-explorer-artwork-script/1.0 (fan project)" } });
        if (!res.ok) err(p.id, `source URL responded ${res.status}`);
        await new Promise((ok) => setTimeout(ok, 300));
      } catch (e) {
        err(p.id, `source URL failed: ${e.message}`);
      }
    }
    rows.push({ p, r });
  }
  return { errors, warnings, rows, art };
}

const KIND = { poster: "Poster", "season-poster": "Season 1 poster", "title-card": "Title card" };

export function report({ errors, warnings, rows, art }) {
  const count = (f) => rows.filter(f).length;
  const verified = count(({ r }) => r.status === "verified");
  const unverified = count(({ r }) => r.status === "unverified");
  const missing = rows.filter(({ r }) => r.status === "missing");
  const unreleased = missing.filter(({ r }) => /^No official poster released yet/.test(r.reason));
  const cell = (s) => String(s ?? "").replace(/\|/g, "\\|");
  const lines = [
    "# Artwork audit",
    "",
    `Generated by \`node scripts/validate-artwork.mjs\` from data/artwork.json (resolved ${art.generated}).`,
    "",
    "| | Projects |",
    "|---|---|",
    `| Verified artwork (reviewed: the image shows this exact project) | ${verified} |`,
    `| — official poster | ${count(({ r }) => r.status === "verified" && r.kind === "poster")} |`,
    `| — official season 1 poster (series) | ${count(({ r }) => r.status === "verified" && r.kind === "season-poster")} |`,
    `| — official title card, shown uncropped (no poster available) | ${count(({ r }) => r.status === "verified" && r.kind === "title-card")} |`,
    `| Unverified artwork (found, not yet reviewed) | ${unverified} |`,
    `| Missing: not released, no poster yet | ${unreleased.length} |`,
    `| Missing: released, no verified artwork in available sources | ${missing.length - unreleased.length} |`,
    `| Incorrect artwork (validation errors) | ${errors.length} |`,
    "",
    "Sources: each project's own English Wikipedia article (non-free promotional artwork used there under fair use; file pages linked below). TMDB is used for missing posters and for backdrops when `TMDB_API_KEY` is set; none was configured for this run, so no backdrops exist yet.",
    "",
    errors.length ? `## Errors\n\n${errors.map((e) => `- ${e}`).join("\n")}\n` : "## Errors\n\nNone.\n",
    `## Warnings\n\n${warnings.length ? warnings.map((w) => `- ${w}`).join("\n") : "None."}\n`,
    "## Every project",
    "",
    "| ID | Project | Artwork | Status | Source / reason |",
    "|---|---|---|---|---|",
    ...rows.map(({ p, r }) =>
      r.status === "missing"
        ? `| ${p.id} | ${cell(p.title)} | none (placeholder) | missing | ${cell(r.reason)} |`
        : `| ${p.id} | ${cell(p.title)} | ${KIND[r.kind] ?? r.kind} ${r.width}×${r.height} | ${r.status}${r.verified ? ` ${r.verified}` : ""} | ${r.file ? `[${cell(r.file)}](https://en.wikipedia.org/wiki/${encodeURIComponent(r.file.replace(/ /g, "_"))})` : `[${cell(r.url.split("/").pop())}](${r.url})`} |`,
    ),
    "",
  ];
  writeFileSync(`${root}docs/artwork-audit.md`, lines.join("\n"));
  return { verified, unverified, missing: missing.length, unreleased: unreleased.length };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await validate({ remote: process.argv.includes("--remote") });
  const totals = report(result);
  for (const e of result.errors) console.log(`ERROR ${e}`);
  console.log(`\n${totals.verified} verified, ${totals.unverified} unverified, ${totals.missing} missing (${totals.unreleased} unreleased); ${result.errors.length} errors, ${result.warnings.length} warnings`);
  console.log("report: docs/artwork-audit.md");
  if (result.errors.length) process.exitCode = 1;
}
