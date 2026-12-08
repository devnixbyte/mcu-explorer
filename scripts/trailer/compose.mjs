/**
 * Renders the edits in stage.js to video, frame by frame, from the recorded footage.
 *   node scripts/trailer/compose.mjs <work-dir> [trailer|short|vertical ...] [--from=s --to=s --stills]
 * Needs the production site running on :3200 (for its fonts). Writes <work>/out/<name>-video.mp4
 * (no audio) and <work>/out/<name>-cues.json (edit points and interface sounds for music.py).
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { GPU_ARGS } from "./recorder.mjs";

const BASE = process.env.BASE ?? "http://localhost:3200";
const ROOT = new URL("../..", import.meta.url).pathname;
const HERE = new URL(".", import.meta.url).pathname;
const args = process.argv.slice(2);
const WORK = args[0];
const opt = Object.fromEntries(
  args
    .filter((a) => a.startsWith("--"))
    .map((a) => a.slice(2).split("="))
    .map(([k, v]) => [k, v ?? true]),
);
const names = args.slice(1).filter((a) => !a.startsWith("--"));
const FPS = 30;
mkdirSync(`${WORK}/out`, { recursive: true });

// The site's own @font-face rules, pointed at the running server.
const css = readdirSync(`${ROOT}/.next/static/chunks`)
  .filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(`${ROOT}/.next/static/chunks/${f}`, "utf8"))
  .join("\n");
const faces = (css.match(/@font-face\{[^}]*\}/g) ?? [])
  .filter((r) => !/Fallback/.test(r))
  .map((r) => r.replace(/url\(\.\.\/media\//g, "url(/_next/static/media/"))
  .join("\n");
const html = readFileSync(`${HERE}/stage.html`, "utf8").replace(
  "/* FONT_FACES (the site's own typefaces, injected by compose.mjs) */",
  faces,
);

const browser = await chromium.launch({ args: GPU_ARGS });
for (const name of names.length ? names : ["trailer", "short", "vertical"]) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1920 } });
  page.on("pageerror", (e) => console.error("stage error:", e.message));
  await page.route(`${BASE}/__trailer/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/__trailer/", "");
    if (path === "stage.html") return route.fulfill({ body: html, contentType: "text/html" });
    if (path === "stage.js") return route.fulfill({ path: `${HERE}/stage.js`, contentType: "text/javascript" });
    const file = `${WORK}/${path}`;
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: file, contentType: file.endsWith(".json") ? "application/json" : "image/jpeg" });
  });
  await page.goto(`${BASE}/__trailer/stage.html`);
  const spec = await page.evaluate(
    (n) => ({
      W: window.SPECS[n].W,
      H: window.SPECS[n].H,
      duration: window.SPECS[n].duration,
      sections: window.SPECS[n].sections,
    }),
    name,
  );
  await page.setViewportSize({ width: spec.W, height: spec.H });
  const cues = await page.evaluate((n) => window.setup(window.SPECS[n]), name);
  writeFileSync(
    `${WORK}/out/${name}-cues.json`,
    JSON.stringify({ duration: spec.duration, sections: spec.sections, cues }, null, 1),
  );

  const from = Number(opt.from ?? 0);
  const to = Number(opt.to ?? spec.duration);
  const stage = page.locator("#stage");
  if (opt.stills) {
    // Preview stills: one frame every `--every` seconds.
    const every = Number(opt.every ?? 1);
    mkdirSync(`${WORK}/stills/${name}`, { recursive: true });
    for (let t = from; t < to; t += every) {
      await page.evaluate((t) => window.renderFrame(t), t);
      await stage.screenshot({
        path: `${WORK}/stills/${name}/${t.toFixed(2).padStart(6, "0")}.jpg`,
        type: "jpeg",
        quality: 85,
      });
    }
    console.log(name, "stills written");
    await page.close();
    continue;
  }
  const out = `${WORK}/out/${name}-video.mp4`;
  const ff = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(FPS),
      "-c:v",
      "mjpeg",
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-preset",
      "slow",
      "-crf",
      "15",
      "-pix_fmt",
      "yuv420p",
      "-r",
      String(FPS),
      out,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const done = new Promise((r) => ff.on("close", r));
  const t0 = Date.now();
  const total = Math.round((to - from) * FPS);
  for (let i = 0; i < total; i++) {
    const t = from + i / FPS;
    await page.evaluate((t) => window.renderFrame(t), t);
    const buf = await stage.screenshot({ type: "jpeg", quality: 96 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 150 === 0) console.log(name, `${i}/${total}`, `${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await done;
  console.log(name, "→", out, `${((Date.now() - t0) / 1000).toFixed(0)}s`);
  await page.close();
}
await browser.close();
