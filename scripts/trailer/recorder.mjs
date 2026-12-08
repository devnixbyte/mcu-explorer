/**
 * Records real browser footage through the Chrome DevTools screencast: high-quality JPEG frames
 * with their own timestamps (resampled to a constant frame rate when the video is composed).
 * Playwright's built-in recorder uses a low fixed bitrate that blurs text at 1080p. Run the browser
 * with GPU rasterisation (see GPU_ARGS) or the map renders at well under 30 fps.
 */
import { mkdirSync, writeFileSync, rmSync } from "node:fs";

export const GPU_ARGS = [
  "--enable-gpu",
  "--use-gl=angle",
  "--use-angle=gl-egl",
  "--ignore-gpu-blocklist",
  "--enable-gpu-rasterization",
];

export async function startRecording(page, dir, { width, height, quality = 94 }) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  const marks = [];
  let t0 = null;
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    if (t0 === null) t0 = metadata.timestamp;
    const name = `f${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(`${dir}/${name}`, Buffer.from(data, "base64"));
    frames.push({ name, t: +(metadata.timestamp - t0).toFixed(4) });
    try {
      await cdp.send("Page.screencastFrameAck", { sessionId });
    } catch {}
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality,
    maxWidth: width,
    maxHeight: height,
    everyNthFrame: 1,
  });
  return {
    /** Marks a moment (a click, a tap) so the soundtrack can put an interface sound on it. */
    mark(label, extra = {}) {
      marks.push({ label, epoch: Date.now() / 1000, ...extra });
    },
    async stop() {
      await new Promise((r) => setTimeout(r, 250));
      await cdp.send("Page.stopScreencast");
      // Screencast timestamps are wall-clock seconds, so marks share their time base.
      const out = marks.map(({ epoch, ...m }) => ({ ...m, t: +(epoch - t0).toFixed(3) }));
      const duration = frames.at(-1)?.t ?? 0;
      writeFileSync(`${dir}/clip.json`, JSON.stringify({ width, height, duration, frames, marks: out }, null, 1));
      return { frames: frames.length, duration: +duration.toFixed(2), fps: +(frames.length / duration).toFixed(1) };
    },
  };
}

/**
 * Frame-by-frame capture for page clips (scrolling, clicking, typing): every frame is a screenshot
 * taken after the real page has laid out and painted, stamped 1/fps apart. Heavy pages scroll at
 * well under 30 fps in a headless browser, so live capture would stutter; this does not.
 */
export async function startStepping(page, dir, { fps = 30, quality = 94 } = {}) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const frames = [];
  const marks = [];
  const mobile = page.viewportSize().width < 700;
  const t = () => frames.length / fps;
  const shot = async () => {
    const name = `f${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(`${dir}/${name}`, await page.screenshot({ type: "jpeg", quality }));
    frames.push({ name, t: +t().toFixed(4) });
  };
  return {
    fps,
    shot,
    async hold(ms) {
      for (let i = 0, n = Math.round((ms / 1000) * fps); i < n; i++) {
        await page.waitForTimeout(1000 / fps);
        await shot();
      }
    },
    mark(label, extra = {}) {
      marks.push({ label, t: +t().toFixed(3), ...extra });
    },
    async stop() {
      const size = page.viewportSize();
      const scale = mobile ? 2.5 : 1;
      writeFileSync(
        `${dir}/clip.json`,
        JSON.stringify(
          { width: size.width * scale, height: size.height * scale, duration: t(), frames, marks },
          null,
          1,
        ),
      );
      return { frames: frames.length, duration: +t().toFixed(2), fps };
    },
  };
}
