/**
 * Records the trailer footage from the real, running site (production build).
 *   pnpm build && pnpm start -p 3200
 *   node scripts/trailer/record.mjs [work-dir] [clip ...]
 * Every clip is real input on the real app: mouse moves, clicks, wheel scrolling and typing on
 * desktop; taps and scrolling on a phone-sized viewport. Camera moves on the map are the map's own
 * zoom and pan, eased. A pointer (desktop) or touch ring (phone) is drawn in the page so viewers
 * can follow the interaction; it never intercepts input.
 */
import { chromium } from "@playwright/test";
import { GPU_ARGS, startRecording, startStepping } from "./recorder.mjs";

const BASE = process.env.BASE ?? "http://localhost:3200";
const WORK = process.argv[2] ?? ".trailer";
const ONLY = process.argv.slice(3);

// Watched titles for the Watch Guide (this browser's storage only).
const WATCHED = [
  "iron-man",
  "thor",
  "captain-america-first-avenger",
  "the-avengers",
  "winter-soldier",
  "guardians-of-the-galaxy",
  "age-of-ultron",
];

const POINTER = `(() => {
  const mobile = matchMedia("(pointer: coarse)").matches;
  const css = document.createElement("style");
  css.textContent = \`
    #trailer-pointer{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .25s;will-change:transform}
    #trailer-pointer svg{display:block;filter:drop-shadow(0 2px 6px rgb(0 0 0 / .6)) drop-shadow(0 0 10px rgb(229 72 85 / .35))}
    .trailer-ripple{position:fixed;z-index:2147483646;pointer-events:none;border-radius:999px;border:2px solid #f0606c;
      box-shadow:0 0 18px rgb(229 72 85 / .55), inset 0 0 12px rgb(229 72 85 / .35);transform:translate(-50%,-50%) scale(.3);
      animation:trailer-ripple .6s cubic-bezier(.2,.7,.2,1) forwards}
    @keyframes trailer-ripple{to{transform:translate(-50%,-50%) scale(1);opacity:0}}\`;
  const pointer = document.createElement("div");
  pointer.id = "trailer-pointer";
  pointer.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2 L3 24 L9 18.5 L13 27.5 L17 25.8 L13 17 L21.5 17 Z" fill="#f4f2f0" stroke="#090a0f" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const ripple = (x, y, size) => {
    const r = document.createElement("div");
    r.className = "trailer-ripple";
    Object.assign(r.style, { left: x + "px", top: y + "px", width: size + "px", height: size + "px" });
    document.documentElement.append(r);
    setTimeout(() => r.remove(), 700);
  };
  addEventListener("DOMContentLoaded", () => {
    document.head.append(css);
    if (!mobile) document.documentElement.append(pointer);
  });
  if (!mobile) {
    addEventListener("mousemove", (e) => { pointer.style.opacity = "1"; pointer.style.transform = \`translate(\${e.clientX - 3}px,\${e.clientY - 2}px)\`; }, true);
    addEventListener("mousedown", (e) => ripple(e.clientX, e.clientY, 46), true);
  } else {
    addEventListener("touchstart", (e) => { for (const t of e.changedTouches) ripple(t.clientX, t.clientY, 64); }, true);
  }
})();`;

// Phones get their own browser: the screencast only captures device pixels when the scale factor
// is forced at launch.
const browsers = {};
const browserFor = async (mobile) =>
  (browsers[mobile] ??= await chromium.launch({
    args: mobile ? [...GPU_ARGS, "--force-device-scale-factor=2.5"] : GPU_ARGS,
  }));

async function newPage(mobile) {
  const ctx = await (
    await browserFor(mobile)
  ).newContext(
    mobile
      ? { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true }
      : { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  );
  return ctx;
}

async function open(path, { mobile = false, seed = {} } = {}) {
  const ctx = await newPage(mobile);
  await ctx.addInitScript((seed) => {
    try {
      // A returning visitor in the same session: no loading screen in the footage.
      localStorage.setItem("mcu-explorer:intro-seen", "trailer");
      sessionStorage.setItem("mcu-explorer:session", "1");
      localStorage.removeItem("mcu-explorer:map-view");
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    } catch {}
  }, seed);
  await ctx.addInitScript(POINTER);
  const p = await ctx.newPage();
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && p.errors.push(m.text()));
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  await p.waitForFunction(() => !document.querySelector("[data-app-loader]"), null, { timeout: 30000 });
  p.mobile = mobile;
  return p;
}

const wait = (p, ms) => p.waitForTimeout(ms);
const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
let mouse = { x: 960, y: 600 };
// In a stepped clip every helper advances the film frame by frame; in a live clip it runs in real time.
let film = null;
const frame = async (p, ms = 16) => (film ? film.shot() : wait(p, ms));
const pause = (p, ms) => (film ? film.hold(ms) : wait(p, ms));
const framesFor = (ms) => Math.max(2, Math.round((ms / 1000) * (film?.fps ?? 60)));

/** Moves the real mouse along an eased, slightly arched path. */
async function glide(p, x, y, ms = 700) {
  const from = { ...mouse };
  const n = framesFor(ms);
  for (let i = 1; i <= n; i++) {
    const e = easeIO(i / n);
    const arc = Math.sin(Math.PI * (i / n)) * 18;
    await p.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e - arc);
    await frame(p, 14);
  }
  mouse = { x, y };
}
async function press(p, rec, label) {
  rec.mark("click", { label });
  await p.mouse.down();
  await p.mouse.up();
}
async function click(p, rec, x, y, label) {
  await glide(p, x, y);
  await pause(p, 170);
  await press(p, rec, label);
}
async function clickEl(p, rec, locator, label) {
  const b = await locator.boundingBox();
  await click(p, rec, b.x + b.width / 2, b.y + b.height / 2, label);
}
async function tapEl(p, rec, locator, label) {
  const b = await locator.boundingBox();
  rec.mark("tap", { label });
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}
/**
 * Eased scroll of the page (or the scrolling panel under the centre) by `dy` over `ms`. Each frame
 * sets the real scroll position, so the page renders exactly what a reader scrolling would see.
 */
async function scroll(p, dy, ms) {
  const n = framesFor(ms);
  const y0 = await p.evaluate(() => {
    let el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    while (
      el &&
      el !== document.body &&
      !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))
    )
      el = el.parentElement;
    window.__box = el && el !== document.body ? el : document.scrollingElement;
    return window.__box.scrollTop;
  });
  for (let i = 1; i <= n; i++) {
    await p.evaluate((y) => (window.__box.scrollTop = y), y0 + dy * easeIO(i / n));
    await frame(p);
  }
}

// Map helpers: the page exposes the Cytoscape instance on its container (as the screenshot script uses).
const CY = `document.querySelector('[data-testid="graph-canvas"]')._cyreg.cy`;
const view = (p) =>
  p.evaluate(
    `(() => { const cy = ${CY}; const z = cy.zoom(), pan = cy.pan(); return { zoom: z, cx: (cy.width() / 2 - pan.x) / z, cy: (cy.height() / 2 - pan.y) / z }; })()`,
  );
const nodeModel = (p, id) =>
  p.evaluate(
    `(() => { const n = ${CY}.getElementById(${JSON.stringify(id)}); return n.nonempty() ? n.position() : null; })()`,
  );
const nodeScreen = (p, id) =>
  p.evaluate(
    `(() => { const cy = ${CY}; const n = cy.getElementById(${JSON.stringify(id)}); if (n.empty()) return null; const r = cy.container().getBoundingClientRect(); const q = n.renderedPosition(); return { x: r.left + q.x, y: r.top + q.y, w: n.renderedWidth() }; })()`,
  );
/** Eased camera move: zoom interpolates geometrically, the centre in model space. */
const camera = (p, to, ms) =>
  p.evaluate(
    `(${(cyExpr, to, ms) =>
      new Promise((res) => {
        const cy = eval(cyExpr);
        const z0 = cy.zoom(),
          pan = cy.pan();
        const c0 = { x: (cy.width() / 2 - pan.x) / z0, y: (cy.height() / 2 - pan.y) / z0 };
        const e = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
        const s = performance.now();
        const step = () => {
          const x = Math.min(1, (performance.now() - s) / ms),
            k = e(x);
          const z = z0 * Math.pow(to.zoom / z0, k);
          const cx = c0.x + (to.cx - c0.x) * k,
            cyy = c0.y + (to.cy - c0.y) * k;
          cy.viewport({ zoom: z, pan: { x: cy.width() / 2 - cx * z, y: cy.height() / 2 - cyy * z } });
          if (x < 1) requestAnimationFrame(step);
          else res();
        };
        step();
      })})(${JSON.stringify(CY)}, ${JSON.stringify(to)}, ${ms})`,
  );
/** Scrolls through the page once so lazy posters are cached before filming (no placeholders on camera). */
async function prewarm(p) {
  await p.evaluate(async () => {
    const box = document.scrollingElement;
    for (let y = 0; y < Math.min(box.scrollHeight, 9000); y += 700) {
      box.scrollTop = y;
      await new Promise((r) => setTimeout(r, 90));
    }
    box.scrollTop = 0;
  });
  await p.waitForLoadState("networkidle");
  await p.waitForTimeout(500);
}
const mapReady = (p) => p.waitForSelector('[data-testid="graph-canvas"][data-ready="true"]', { timeout: 60000 });

const clips = {
  /** The multiverse map: whole view, into the Sacred Timeline, then three projects selected. */
  async graph() {
    const p = await open("/");
    await mapReady(p);
    await p.getByRole("button", { name: /Hide sidebar/ }).click();
    await wait(p, 300);
    await p.getByRole("button", { name: "Fit everything" }).click();
    await wait(p, 1200);
    const fit = await view(p);
    const core = await nodeModel(p, "galaxy:earth-616");
    await p.mouse.move(mouse.x, mouse.y);
    const rec = await startRecording(p, `${WORK}/clips/graph`, { width: 1920, height: 1080 });
    rec.mark("start");
    await camera(p, { zoom: fit.zoom * 0.92, cx: fit.cx, cy: fit.cy }, 1); // a touch wider to start
    await wait(p, 1400);
    rec.mark("zoom-in");
    await camera(
      p,
      { zoom: fit.zoom * 2.1, cx: core.x + (fit.cx - core.x) * 0.25, cy: core.y + (fit.cy - core.y) * 0.2 },
      4200,
    );
    await wait(p, 500);
    for (const id of ["endgame", "no-way-home", "deadpool-and-wolverine"]) {
      const at = await nodeScreen(p, id);
      if (!at) throw new Error("node not found: " + id);
      await glide(p, at.x - 40, at.y + 30, 650);
      await glide(p, at.x, at.y, 350);
      await wait(p, 450); // hover card
      rec.mark("click", { label: id });
      await p.mouse.down();
      await wait(p, 60);
      await p.mouse.up();
      await wait(p, 2400);
    }
    rec.mark("end");
    await wait(p, 600);
    return [p, rec];
  },
  /** The whole network, drifting out from the Sacred Timeline to every universe (closing shot). */
  async graphOut() {
    const p = await open("/");
    await mapReady(p);
    await p.getByRole("button", { name: /Hide sidebar/ }).click();
    await wait(p, 300);
    await p.getByRole("button", { name: "Fit everything" }).click();
    await wait(p, 1200);
    const fit = await view(p);
    const core = await nodeModel(p, "galaxy:earth-616");
    await camera(p, { zoom: fit.zoom * 2.6, cx: core.x, cy: core.y }, 1);
    await p.mouse.move(1900, 1070);
    await wait(p, 1500);
    const rec = await startRecording(p, `${WORK}/clips/graphOut`, { width: 1920, height: 1080 });
    await wait(p, 600);
    await camera(p, { zoom: fit.zoom * 0.82, cx: fit.cx, cy: fit.cy + 40 }, 9000);
    await wait(p, 1500);
    return [p, rec];
  },
  /** Timeline list: release order, then the chronological story order, with posters and dates. */
  async timeline() {
    const p = await open("/timeline?view=list");
    await wait(p, 800);
    await p
      .getByRole("button", { name: /Hide sidebar|Hide filters|Collapse/ })
      .first()
      .click()
      .catch(() => {});
    await p.getByRole("tab", { name: "Chronological story" }).click();
    await prewarm(p);
    await p.getByRole("tab", { name: "Movies & series" }).click();
    await prewarm(p);
    await wait(p, 500);
    const rec = (film = await startStepping(p, `${WORK}/clips/timeline`));
    await glide(p, 1100, 700, 900);
    await scroll(p, 520, 1500);
    await pause(p, 700);
    await scroll(p, -520, 900);
    await pause(p, 700);
    await clickEl(p, rec, p.getByRole("tab", { name: "Chronological story" }), "chronological");
    await pause(p, 1300);
    await glide(p, 1150, 720, 500);
    await scroll(p, 900, 2600);
    await pause(p, 900);
    return [p, rec];
  },
  /** The project database: poster grid, and a canon-classification filter. */
  async projects() {
    const p = await open("/projects");
    await p.getByRole("button", { name: "Phase 3", exact: true }).click();
    await prewarm(p);
    await p.getByRole("button", { name: "Phase 3", exact: true }).click();
    await prewarm(p);
    const rec = (film = await startStepping(p, `${WORK}/clips/projects`));
    await glide(p, 1120, 640, 700);
    await scroll(p, 700, 2200);
    await pause(p, 600);
    await scroll(p, -700, 900);
    await pause(p, 500);
    await clickEl(p, rec, p.getByRole("button", { name: "Phase 3", exact: true }), "filter");
    await pause(p, 1200);
    await glide(p, 1200, 700, 500);
    await scroll(p, 500, 1500);
    await pause(p, 800);
    return [p, rec];
  },
  /** Characters: portraits, universes, and one character's appearances. */
  async characters() {
    const p = await open("/characters");
    await prewarm(p);
    const rec = (film = await startStepping(p, `${WORK}/clips/characters`));
    await glide(p, 900, 560, 700);
    await scroll(p, 300, 900);
    await pause(p, 500);
    await scroll(p, -300, 600);
    await pause(p, 300);
    await clickEl(p, rec, p.getByRole("button", { name: "Revised X-Men timeline" }), "filter");
    await pause(p, 1300);
    await clickEl(p, rec, p.getByRole("button", { name: "All universes" }), "filter");
    await pause(p, 900);
    await clickEl(p, rec, p.getByRole("link", { name: /Wanda Maximoff/ }).first(), "open");
    await p.waitForURL(/wanda-maximoff/);
    await pause(p, 1100);
    await glide(p, 900, 760, 500);
    await scroll(p, 380, 1200);
    await pause(p, 1200);
    return [p, rec];
  },
  /** Watch Guide: a personal plan for a goal, recommendations, and progress. */
  async watch() {
    const p = await open("/watch-guide", { seed: { "mcu-explorer:watched": JSON.stringify(WATCHED) } });
    await wait(p, 800);
    const rec = (film = await startStepping(p, `${WORK}/clips/watch`));
    await glide(p, 1300, 420, 800);
    await pause(p, 600);
    await scroll(p, 380, 1100);
    await pause(p, 600);
    const goal = p.getByPlaceholder("Or search any film or series…");
    await clickEl(p, rec, goal, "goal");
    await pause(p, 250);
    for (const ch of "Brand New") {
      await p.keyboard.type(ch);
      rec.mark("key");
      await pause(p, 75);
    }
    await pause(p, 600);
    const option = p.getByRole("option", { name: /Brand New Day/ }).first();
    await clickEl(p, rec, option, "pick");
    await pause(p, 1500);
    // Mark the next title in the plan as watched.
    const next = p.locator('[aria-label^="Mark "][aria-checked="false"]:not([disabled])').first();
    const nb = await next.boundingBox();
    if (nb.y > 880 || nb.y < 120) await scroll(p, nb.y - 560, 900);
    await pause(p, 300);
    await clickEl(p, rec, next, "watched");
    await pause(p, 1600);
    await scroll(p, 500, 1400);
    await pause(p, 900);
    return [p, rec];
  },

  /** Cold open: a first visit, the site's own loading sequence handing over to the map (live). */
  async loader() {
    const ctx = await newPage(false);
    await ctx.addInitScript(POINTER);
    const p = await ctx.newPage();
    p.errors = [];
    p.on("pageerror", (e) => p.errors.push(e.message));
    await p.setContent('<body style="margin:0;background:#090a0f"></body>');
    const rec = await startRecording(p, `${WORK}/clips/loader`, { width: 1920, height: 1080 });
    rec.mark("start");
    await p.goto(BASE + "/", { waitUntil: "commit" });
    await p.waitForFunction(() => !document.querySelector("[data-app-loader]"), null, { timeout: 60000 });
    rec.mark("end");
    await wait(p, 3000);
    return [p, rec];
  },
  /** A project page: Avengers: Endgame, its canon classification, and what connects to it. */
  async project() {
    const p = await open("/projects/endgame");
    await prewarm(p);
    const rec = (film = await startStepping(p, `${WORK}/clips/project`));
    await glide(p, 1180, 520, 900);
    await pause(p, 500);
    const canon = await p.getByRole("heading", { name: "Canon classification" }).boundingBox();
    await scroll(p, canon.y - 600, 1800);
    await pause(p, 900);
    const links = await p.getByRole("heading", { name: "What connects to this project?" }).boundingBox();
    await glide(p, 1240, 640, 500);
    await scroll(p, links.y - 150, 2200);
    await pause(p, 500);
    // Hover two of the connected projects, as a reader would.
    const items = p.locator('[aria-label^="Projects connected to"] a');
    const n = await items.count();
    for (const i of [0, Math.min(n - 1, 3)]) {
      const b = await items.nth(i).boundingBox();
      if (b && b.y > 80 && b.y < 1000) {
        await glide(p, b.x + b.width / 2, b.y + b.height / 2, 650);
        await pause(p, 1000);
      }
    }
    await pause(p, 600);
    return [p, rec];
  },
  /** Earth designations: every universe and where its number comes from. */
  async earths() {
    const p = await open("/universes");
    await prewarm(p);
    const rec = (film = await startStepping(p, `${WORK}/clips/earths`));
    await glide(p, 1100, 600, 800);
    await pause(p, 900);
    // Down to the Spider-Verse Earths, one card per Earth.
    const sv = await p.getByTestId("spider-verse-earths").boundingBox();
    await scroll(p, sv.y - 110, 3200);
    await pause(p, 800);
    await scroll(p, 520, 2000);
    await pause(p, 900);
    return [p, rec];
  },
  /**
   * Legacy & Lineage (live: the tree's own entrance animation plays in real time). The hero, a
   * featured family opening into its tree, a person selected, and their bloodline traced.
   */
  async legacy() {
    const p = await open("/legacy");
    await prewarm(p);
    // Load the Asgardian tree once so its portraits are cached, then return to the default.
    const card = (id) => p.locator(`[data-family-card="${id}"]`);
    await card("asgard").click();
    await wait(p, 2500);
    await card("maximoff").click();
    await wait(p, 2000);
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.mouse.move(mouse.x, mouse.y);
    await wait(p, 800);
    const rec = await startRecording(p, `${WORK}/clips/legacy`, { width: 1920, height: 1080 });
    rec.mark("start");
    await wait(p, 600);
    await glide(p, 640, 470, 900);
    await wait(p, 700);
    await scroll(p, 400, 1500);
    await wait(p, 500);
    await clickEl(p, rec, card("asgard"), "family");
    await wait(p, 3000);
    const node = (id) => p.locator(`[data-person="${id}"] button[aria-pressed]`);
    await clickEl(p, rec, node("loki"), "loki");
    await wait(p, 1700);
    const panel = p.getByTestId("lineage-panel");
    await clickEl(p, rec, panel.getByRole("button", { name: "Both", exact: true }), "trace");
    await wait(p, 2200);
    await clickEl(p, rec, node("odin"), "odin");
    await wait(p, 1200);
    await clickEl(p, rec, panel.getByRole("button", { name: "Descendants", exact: true }), "trace");
    await wait(p, 2600);
    rec.mark("end");
    return [p, rec];
  },
  /** The connection finder: how two people are related, then the path shown in the tree (live). */
  async lineageTools() {
    const p = await open("/legacy?family=asgard");
    await prewarm(p);
    const tool = p.getByTestId("connection-tool");
    await tool.scrollIntoViewIfNeeded();
    await p.evaluate(() => scrollBy({ top: 260, behavior: "instant" }));
    await wait(p, 600);
    await p.mouse.move(mouse.x, mouse.y);
    const rec = await startRecording(p, `${WORK}/clips/lineageTools`, { width: 1920, height: 1080 });
    rec.mark("start");
    await wait(p, 700);
    for (const [id, value] of [
      ["link-a", "love"],
      ["link-b", "bor"],
    ]) {
      await clickEl(p, rec, p.getByTestId(id), id);
      await wait(p, 250);
      await p.getByTestId(id).selectOption(value);
      await wait(p, 900);
    }
    await glide(p, 1180, (await p.getByTestId("connection-result").boundingBox()).y + 12, 700);
    await wait(p, 1600);
    await clickEl(p, rec, p.getByRole("button", { name: "Show the path in the tree" }), "show");
    await wait(p, 3600);
    rec.mark("end");
    return [p, rec];
  },

  // Phone (1080 × 1920 footage) for the vertical cut.
  async mGraph() {
    const p = await open("/", { mobile: true });
    await mapReady(p);
    await wait(p, 1500);
    const v = await view(p);
    const core = await nodeModel(p, "galaxy:earth-616");
    const rec = await startRecording(p, `${WORK}/clips/mGraph`, { width: 1080, height: 1920 });
    await wait(p, 1200);
    await camera(p, { zoom: v.zoom * 2.4, cx: core.x, cy: core.y }, 3600);
    await wait(p, 500);
    const at = await nodeScreen(p, "endgame");
    rec.mark("tap", { label: "endgame" });
    await p.touchscreen.tap(at.x, at.y);
    await wait(p, 3200);
    return [p, rec];
  },
  async mTimeline() {
    const p = await open("/timeline", { mobile: true });
    await prewarm(p);
    const rec = (film = await startStepping(p, `${WORK}/clips/mTimeline`));
    await pause(p, 600);
    await scroll(p, 520, 1600);
    await pause(p, 500);
    await scroll(p, 900, 2200);
    await pause(p, 600);
    return [p, rec];
  },
  async mCharacters() {
    const p = await open("/characters", { mobile: true });
    await prewarm(p);
    const rec = (film = await startStepping(p, `${WORK}/clips/mCharacters`));
    await pause(p, 500);
    await scroll(p, 700, 2000);
    await pause(p, 400);
    await scroll(p, 700, 1800);
    await pause(p, 500);
    return [p, rec];
  },
  async mWatch() {
    const p = await open("/watch-guide", { mobile: true, seed: { "mcu-explorer:watched": JSON.stringify(WATCHED) } });
    await prewarm(p);
    const rec = (film = await startStepping(p, `${WORK}/clips/mWatch`));
    await pause(p, 1000);
    // Down to the next title not yet watched, then tick it off.
    const next = p.locator('[aria-label^="Mark "][aria-checked="false"]:not([disabled])').first();
    const nb = await next.boundingBox();
    await scroll(p, nb.y - 300, 2600);
    await pause(p, 500);
    await tapEl(p, rec, next, "watched");
    await pause(p, 1600);
    await scroll(p, 420, 1400);
    await pause(p, 500);
    return [p, rec];
  },
  async mLegacy() {
    const p = await open("/legacy?family=maximoff", { mobile: true });
    await prewarm(p);
    const rec = (film = await startStepping(p, `${WORK}/clips/mLegacy`));
    await pause(p, 700);
    const tree = await p.getByTestId("lineage-tree").boundingBox();
    await scroll(p, tree.y - 120, 2400);
    await pause(p, 600);
    await tapEl(p, rec, p.locator('[data-person="wanda-maximoff"] button[aria-pressed]'), "wanda");
    await pause(p, 1800);
    return [p, rec];
  },
};

for (const [name, run] of Object.entries(clips)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  mouse = { x: 960, y: 600 };
  const [p, rec] = await run();
  const r = await rec.stop();
  film = null;
  console.log(name.padEnd(12), r, p.errors.length ? p.errors : "");
  await p.context().close();
}
for (const b of Object.values(browsers)) await b.close();
