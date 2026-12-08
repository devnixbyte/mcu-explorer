/**
 * Regenerates the README screenshots in docs/screenshots/ from the real app.
 *   pnpm build && pnpm start -p 3200        (in another terminal)
 *   node scripts/capture-screenshots.mjs [base-url]
 * Desktop shots use a 1600×900 viewport at 2× device pixels, downscaled to 1600×900 WebP so text
 * stays crisp. The Watch Guide shot seeds a few watched titles in that browser's localStorage only.
 */
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE = process.argv[2] ?? "http://localhost:3200";
const OUT = new URL("../docs/screenshots", import.meta.url).pathname;
const b = await chromium.launch();
const errors = [];
const save = async (buf, name, width = 1600) => {
  const info = await sharp(buf).resize({ width }).webp({ quality: 80, effort: 6 }).toFile(`${OUT}/${name}`);
  console.log(name, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
};
const desk = async () => {
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    try {
      // A returning viewer: the short loading screen (waited out below), and a few titles watched.
      localStorage.setItem("mcu-explorer:intro-seen", "screenshots");
      localStorage.setItem(
        "mcu-explorer:watched",
        JSON.stringify([
          "iron-man",
          "thor",
          "captain-america-first-avenger",
          "the-avengers",
          "winter-soldier",
          "guardians-of-the-galaxy",
          "age-of-ultron",
        ]),
      );
      localStorage.setItem(
        "mcu-explorer:watch-log",
        JSON.stringify([{ project: "age-of-ultron", at: "2026-11-26T20:00:00.000Z" }]),
      );
    } catch {}
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return p;
};
const ready = async (p) => {
  await p.waitForSelector('[data-testid="graph-canvas"][data-ready="true"]', { timeout: 60000 });
  await p.waitForFunction(() => !document.querySelector("[data-app-loader]"), null, { timeout: 30000 });
};
// Every page: wait until the loading screen has gone.
const settled = (p) => p.waitForFunction(() => !document.querySelector("[data-app-loader]"), null, { timeout: 30000 });
const cyEval = (p, fn, arg) =>
  p.evaluate(
    ({ src, arg }) =>
      new Function("cy", "arg", src)(document.querySelector('[data-testid="graph-canvas"]')._cyreg.cy, arg),
    { src: `return (${fn})(cy, arg)`, arg },
  );

// 01 — the whole multiverse, Sacred Timeline at the centre.
{
  const p = await desk();
  await p.goto(BASE + "/", { waitUntil: "networkidle" });
  await ready(p);
  await p.getByRole("button", { name: /Hide sidebar/ }).click();
  await p.waitForTimeout(400);
  await p.getByRole("button", { name: "Fit everything" }).click();
  await p.waitForTimeout(900);
  await cyEval(p, (cy) => {
    cy.zoom({ level: cy.zoom() * 1.27, renderedPosition: { x: cy.width() / 2, y: cy.height() * 0.55 } });
    cy.panBy({ x: 0, y: -28 });
  });
  await p.waitForTimeout(1200);
  await save(await p.screenshot(), "01-universe-overview.webp");
}
// 02 — a focused project: Avengers: Endgame with its story links lit and the detail panel open.
{
  const p = await desk();
  await p.goto(BASE + "/?focus=endgame", { waitUntil: "networkidle" });
  await ready(p);
  await p.waitForTimeout(1800);
  await save(await p.screenshot(), "02-focused-universe.webp");
}
// 03 — the timeline lanes in release order (sidebar hidden, official connections only).
{
  const p = await desk();
  await p.goto(BASE + "/timeline?view=map", { waitUntil: "networkidle" });
  await settled(p);
  await p.waitForTimeout(1000);
  await p.getByRole("radiogroup", { name: "Connections" }).getByRole("radio", { name: "Official only" }).click();
  await p.getByRole("button", { name: /Hide sidebar/ }).click();
  await p.waitForTimeout(800);
  // Drag back to 2006–2019 (the Infinity Saga years) so no record sits under the pinned lane tags.
  await p.mouse.move(800, 700);
  await p.mouse.down();
  await p.mouse.move(1425, 645, { steps: 10 });
  await p.mouse.move(2050, 590, { steps: 10 });
  await p.mouse.up();
  await p.waitForTimeout(1200);
  await save(await p.screenshot(), "03-timeline.webp");
}
// 04 — a project dossier.
{
  const p = await desk();
  await p.goto(BASE + "/projects/endgame", { waitUntil: "networkidle" });
  await settled(p);
  await p.waitForTimeout(1000);
  await save(await p.screenshot(), "04-project-details.webp");
}
// 05 — the character database.
{
  const p = await desk();
  await p.goto(BASE + "/characters", { waitUntil: "networkidle" });
  await settled(p);
  await p.waitForTimeout(1000);
  await save(await p.screenshot(), "05-characters.webp");
}
// 06 — the Watch Guide with progress.
{
  const p = await desk();
  await p.goto(BASE + "/watch-guide", { waitUntil: "networkidle" });
  await settled(p);
  await p.waitForTimeout(1200);
  await save(await p.screenshot(), "06-watch-guide.webp");
}
// 07 — the Earth designation archive.
{
  const p = await desk();
  await p.goto(BASE + "/universes", { waitUntil: "networkidle" });
  await settled(p);
  await p.waitForTimeout(1000);
  await save(await p.screenshot(), "07-earth-designations.webp");
}
// 10 — Legacy & Lineage: the page header and featured family trees.
{
  const p = await desk();
  await p.goto(BASE + "/legacy", { waitUntil: "networkidle" });
  await settled(p);
  await p.waitForTimeout(1200);
  await save(await p.screenshot(), "10-legacy-lineage.webp");
}
// 11 — a family tree: the Asgardian royal family with Loki selected (adoptive and biological lines).
{
  const p = await desk();
  await p.goto(BASE + "/legacy?family=asgard&person=loki", { waitUntil: "networkidle" });
  await settled(p);
  await p.locator('[data-testid="lineage-viewer"]').scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, -16));
  await p.waitForTimeout(1500);
  await p.getByRole("button", { name: "Fit whole tree" }).click();
  await p.waitForTimeout(1200);
  await save(await p.screenshot(), "11-family-tree.webp");
}
// 08 — mobile: zoomed Sacred Timeline, a project bottom sheet, the single-column timeline.
{
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  await ctx.addInitScript(() => localStorage.setItem("mcu-explorer:intro-seen", "screenshots"));
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  const shots = [];
  await p.goto(BASE + "/", { waitUntil: "networkidle" });
  await ready(p);
  await p.waitForTimeout(1200);
  await p.getByRole("button", { name: /Zoom to Earth-616/ }).tap();
  await p.waitForTimeout(1300);
  shots.push(await p.screenshot());
  await p.goto(BASE + "/?focus=endgame", { waitUntil: "networkidle" });
  await ready(p);
  await p.waitForTimeout(1500);
  shots.push(await p.screenshot());
  await p.goto(BASE + "/timeline", { waitUntil: "networkidle" });
  await settled(p);
  await p.waitForTimeout(1000);
  await p.mouse.wheel(0, 640);
  await p.waitForTimeout(900);
  shots.push(await p.screenshot());
  // Three phones side by side on the site background, with rounded corners and a hairline frame.
  const W = 390 * 2,
    H = 844 * 2,
    gap = 72,
    pad = 64;
  const mask = Buffer.from(`<svg width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="56" ry="56"/></svg>`);
  const frame = Buffer.from(
    `<svg width="${W}" height="${H}"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="56" ry="56" fill="none" stroke="#3a3a47" stroke-width="3"/></svg>`,
  );
  const phones = await Promise.all(
    shots.map(async (s) =>
      sharp(
        await sharp(s)
          .resize(W, H)
          .composite([{ input: mask, blend: "dest-in" }, { input: frame }])
          .png()
          .toBuffer(),
      ).toBuffer(),
    ),
  );
  const canvas = await sharp({
    create: { width: pad * 2 + W * 3 + gap * 2, height: pad * 2 + H, channels: 4, background: "#060608" },
  })
    .composite(phones.map((input, i) => ({ input, left: pad + i * (W + gap), top: pad })))
    .png()
    .toBuffer();
  await save(canvas, "08-mobile.webp", 1600);
}
// 09 — the loading screen on a first visit, once its tasks have reported in.
{
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + "/", { waitUntil: "commit" });
  await p.waitForSelector(".app-loader__tasks li", { timeout: 30000 });
  await p.waitForFunction(
    () => [...document.querySelectorAll(".app-loader__tasks li")].every((li) => li.dataset.state !== "pending"),
    null,
    { timeout: 30000 },
  );
  await p.waitForTimeout(250);
  await save(await p.screenshot(), "09-loading-screen.webp");
}
console.log("page errors:", errors);
await b.close();
