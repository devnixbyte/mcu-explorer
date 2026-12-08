/**
 * The trailer compositor. Runs in a browser page (see compose.mjs), renders one frame per call to
 * window.renderFrame(t), and is screenshotted frame by frame. All footage layers are real recorded
 * frames of the site (record.mjs); everything this file draws is titling, transitions and the
 * background. Every animation is a pure function of t, so renders are repeatable.
 */

// ---------------------------------------------------------------------------------------------
// Palette (the site's design tokens and universe colours)
const C = {
  bg: "#090a0f",
  text: "#f4f2f0",
  muted: "#a4a8b5",
  dim: "#7e8495",
  accent: "#e54855",
  accentStrong: "#f0606c",
  gold: "#f0b44d",
};
const UNIVERSE = [
  "#e54855",
  "#f1be7e",
  "#ad99fb",
  "#1df0f8",
  "#f5d933",
  "#40daa6",
  "#f28aa8",
  "#8ac6f9",
  "#d07525",
  "#b647d2",
];

// ---------------------------------------------------------------------------------------------
// Easing and keyframes
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const smooth = (a, b, t) => easeInOut(clamp((t - a) / (b - a)));

/** Keyframes: [[t, {prop: value}], ...]; each prop eases between the keyframes that set it. */
function sample(kf, t, defaults) {
  const out = { ...defaults };
  const props = new Set(kf.flatMap(([, p]) => Object.keys(p)));
  for (const prop of props) {
    const keys = kf.filter(([, p]) => prop in p).map(([at, p]) => [at, p[prop]]);
    if (t <= keys[0][0]) out[prop] = keys[0][1];
    else if (t >= keys.at(-1)[0]) out[prop] = keys.at(-1)[1];
    else {
      const i = keys.findIndex(([at]) => at > t);
      const [a, va] = keys[i - 1];
      const [b, vb] = keys[i];
      out[prop] = va + (vb - va) * easeInOut((t - a) / (b - a));
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Background: a slow orrery of universe orbits around a glowing core, with a starfield.
function rand(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
const R = rand(7);
const STARS = Array.from({ length: 260 }, () => ({
  x: R() * 2 - 1,
  y: R() * 2 - 1,
  z: 0.3 + R() * 0.7,
  r: 0.4 + R() * 1.1,
  p: R() * 6.28,
}));
const ORBITS = Array.from({ length: 7 }, (_, i) => ({
  rx: 0.17 + i * 0.075,
  ry: (0.17 + i * 0.075) * (0.34 + 0.05 * (i % 3)),
  tilt: -0.42 + i * 0.13,
  color: UNIVERSE[i % UNIVERSE.length],
  speed: (i % 2 ? -1 : 1) * (0.05 + 0.012 * (7 - i)),
  phase: i * 1.7,
  dots: 1 + (i % 3),
}));
const STRANDS = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * Math.PI * 2 + 0.3;
  return {
    a,
    bend: (i % 2 ? 1 : -1) * (0.25 + 0.1 * (i % 3)),
    len: 0.42 + 0.12 * (i % 4),
    color: UNIVERSE[(i + 3) % UNIVERSE.length],
    phase: i * 0.37,
  };
});

function drawBackground(ctx, W, H, t, { o = 1, z = 1, core = 1, strands = 1 }) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  if (o <= 0.001) return;
  const S = Math.min(W, H);
  const cx = W / 2;
  const cy = H / 2;
  ctx.save();
  ctx.globalAlpha = o;
  // Nebula wash in the site's colours.
  const wash = (x, y, r, col, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col.replace("A", a));
    g.addColorStop(1, col.replace("A", 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  wash(cx, cy, S * 0.75 * z, "rgba(229,72,85,A)", 0.13 * core);
  wash(W * 0.16, H * 0.82, S * 0.55, "rgba(29,240,248,A)", 0.045);
  wash(W * 0.86, H * 0.16, S * 0.55, "rgba(173,153,251,A)", 0.05);
  // Stars drift outward as the camera pushes in.
  for (const s of STARS) {
    const k = 1 + (z - 1) * s.z * 1.6;
    const x = cx + s.x * W * 0.6 * k;
    const y = cy + s.y * H * 0.6 * k;
    if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.3 + s.p);
    ctx.globalAlpha = o * 0.5 * tw * s.z;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, s.r * (S / 1080), 0, 6.283);
    ctx.fill();
  }
  ctx.translate(cx, cy);
  ctx.scale(z, z);
  // Branching strands from the core, with light flowing outward.
  for (const st of STRANDS) {
    const L = st.len * S;
    const ex = Math.cos(st.a) * L;
    const ey = Math.sin(st.a) * L * 0.62;
    const mx = Math.cos(st.a + st.bend) * L * 0.5;
    const my = Math.sin(st.a + st.bend) * L * 0.5 * 0.62;
    ctx.lineWidth = 1.2 * (S / 1080);
    ctx.strokeStyle = st.color;
    ctx.globalAlpha = o * 0.13 * strands;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
    const f = (t * 0.32 + st.phase) % 1;
    ctx.setLineDash([L * 0.09, L * 2]);
    ctx.lineDashOffset = -f * L * 1.2;
    ctx.globalAlpha = o * 0.55 * strands * Math.sin(Math.PI * f);
    ctx.lineWidth = 1.8 * (S / 1080);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Orbits with universe dots.
  for (const ob of ORBITS) {
    ctx.save();
    ctx.rotate(ob.tilt + t * 0.012);
    ctx.globalAlpha = o * 0.2;
    ctx.strokeStyle = ob.color;
    ctx.lineWidth = 1 * (S / 1080);
    ctx.beginPath();
    ctx.ellipse(0, 0, ob.rx * S, ob.ry * S, 0, 0, 6.283);
    ctx.stroke();
    for (let d = 0; d < ob.dots; d++) {
      const a = ob.phase + d * (6.283 / ob.dots) + t * ob.speed;
      const x = Math.cos(a) * ob.rx * S;
      const y = Math.sin(a) * ob.ry * S;
      const r = (3 + (d % 2) * 1.5) * (S / 1080);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
      g.addColorStop(0, ob.color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = o * 0.35;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 5, 0, 6.283);
      ctx.fill();
      ctx.globalAlpha = o * 0.95;
      ctx.fillStyle = ob.color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 6.283);
      ctx.fill();
    }
    ctx.restore();
  }
  // The core.
  const breathe = 1 + 0.04 * Math.sin(t * 1.9);
  const cr = 0.085 * S * breathe;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, cr * 2.4);
  g.addColorStop(0, "rgba(255,244,240,0.95)");
  g.addColorStop(0.16, "rgba(240,96,108,0.85)");
  g.addColorStop(0.45, "rgba(229,72,85,0.22)");
  g.addColorStop(1, "rgba(229,72,85,0)");
  ctx.globalAlpha = o * core;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, cr * 2.4, 0, 6.283);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Text animations
function letters(text) {
  return [...text].map((ch) => `<span class="ch">${ch === " " ? "&nbsp;" : ch}</span>`).join("");
}

/** Title: letters rise out of a blur, tracking tightens; leaves by fading up. */
function animTitle(el, local, dur, { inDur = 1.4, outDur = 0.6 } = {}) {
  const chars = el.querySelectorAll(".ch");
  const n = chars.length;
  chars.forEach((c, i) => {
    const p = easeOut(clamp((local - (i / n) * inDur * 0.45) / (inDur * 0.6)));
    c.style.opacity = p;
    c.style.transform = `translateY(${(1 - p) * 0.35}em)`;
    c.style.filter = `blur(${(1 - p) * 10}px)`;
  });
  const track = 1 - easeOut(clamp(local / (inDur * 1.6)));
  el.style.letterSpacing = `${0.04 + track * 0.14}em`;
  const out = smooth(dur - outDur, dur, local);
  el.style.opacity = 1 - out;
  el.style.transform = `translateY(${-out * 14}px)`;
}
/** Rise: the block fades up into place, then fades away. */
function animRise(el, local, dur, { inDur = 0.7, outDur = 0.5, dist = 26 } = {}) {
  const p = easeOut(clamp(local / inDur));
  const out = smooth(dur - outDur, dur, local);
  el.style.opacity = p * (1 - out);
  el.style.transform = `translateY(${(1 - p) * dist - out * 10}px)`;
  el.style.filter = `blur(${(1 - p) * 8 + out * 4}px)`;
  // Children with data-delay arrive after their parent.
  el.querySelectorAll("[data-delay]").forEach((c) => {
    const d = Number(c.dataset.delay);
    const q = easeOut(clamp((local - d) / inDur));
    c.style.opacity = q;
    c.style.transform = `translateY(${(1 - q) * dist * 0.6}px)`;
  });
}
/** Track: wide letter-spacing settles while it fades in (taglines). */
function animTrack(el, local, dur, { inDur = 1.6, outDur = 0.5, from = 0.7, to = 0.32 } = {}) {
  const p = easeOut(clamp(local / inDur));
  const out = smooth(dur - outDur, dur, local);
  el.style.opacity = p * (1 - out);
  el.style.letterSpacing = `${to + (from - to) * (1 - p)}em`;
  el.style.filter = `blur(${(1 - p) * 6}px)`;
}
const ANIM = { title: animTitle, rise: animRise, track: animTrack };

// ---------------------------------------------------------------------------------------------
// Engine
const stage = document.getElementById("stage");
const canvas = document.getElementById("bg");
const ctx = canvas.getContext("2d");
const clipMeta = {};
let SPEC = null;
let layers = [];

async function loadClip(name) {
  if (!clipMeta[name]) clipMeta[name] = await (await fetch(`/__trailer/clips/${name}/clip.json`)).json();
  return clipMeta[name];
}
function frameAt(meta, t) {
  const f = meta.frames;
  let lo = 0;
  let hi = f.length - 1;
  if (t <= f[0].t) return f[0].name;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (f[mid].t <= t + 1e-6) lo = mid;
    else hi = mid - 1;
  }
  return f[lo].name;
}

/** Interface sounds and edit points for the soundtrack, from the footage marks actually shown. */
function cues(spec) {
  const out = [...(spec.cues ?? [])];
  for (const L of layers) {
    if (L.type !== "clip") continue;
    const meta = L.meta;
    const rate = L.rate ?? 1;
    for (const m of meta.marks) {
      const at = L.t0 + (m.t - L.src) / rate;
      if (at >= L.t0 + 0.05 && at <= L.t1 - 0.05 && m.label !== "start" && m.label !== "end" && m.label !== "zoom-in")
        out.push({
          type: m.label === "key" ? "key" : m.label === "tap" || L.clip.startsWith("m") ? "tap" : "click",
          t: +at.toFixed(3),
        });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** A clip's start: seconds into the footage, or "mark:<label>:<offset>" relative to a recorded mark. */
function resolveSrc(L, meta) {
  if (typeof L.src !== "string") return L.src ?? 0;
  const [, label, offset = "0"] = L.src.split(":");
  const m = meta.marks.find((x) => x.label === label);
  if (!m) throw new Error(`no mark "${label}" in clip ${L.clip}`);
  return Math.max(0, m.t + Number(offset));
}

window.setup = async (spec) => {
  SPEC = spec;
  const { W, H } = spec;
  stage.style.width = W + "px";
  stage.style.height = H + "px";
  stage.classList.toggle("vertical", H > W);
  canvas.width = W;
  canvas.height = H;
  for (const L of spec.layers) {
    if (L.type === "clip") {
      const meta = await loadClip(L.clip);
      const wrap = document.createElement("div");
      wrap.className = "clip";
      const img = document.createElement("img");
      img.decoding = "sync";
      wrap.append(img);
      // Footage keeps its own aspect; a phone clip is placed as a card by its keyframes.
      const fw = L.w ?? W;
      const fh = L.h ?? Math.round((fw * meta.height) / meta.width);
      Object.assign(wrap.style, {
        width: fw + "px",
        height: fh + "px",
        left: (W - fw) / 2 + "px",
        top: (L.top ?? (H - fh) / 2) + "px",
      });
      stage.append(wrap);
      layers.push({ ...L, el: wrap, img, meta, src: resolveSrc(L, meta), current: null });
    } else if (L.type === "text") {
      const el = document.createElement("div");
      el.className = "text " + (L.cls ?? "");
      el.innerHTML = L.anim === "title" ? L.html.replace(/>([^<]+)</g, (_, s) => `>${letters(s)}<`) : L.html;
      Object.assign(el.style, L.style ?? {});
      stage.append(el);
      layers.push({ ...L, el });
    } else if (L.type === "scrim") {
      const el = document.createElement("div");
      el.className = "scrim " + (L.cls ?? "");
      stage.append(el);
      layers.push({ ...L, el });
    } else if (L.type === "bg") layers.push(L);
  }
  const vignette = document.createElement("div");
  vignette.className = "vignette";
  stage.append(vignette);
  const fade = document.createElement("div");
  fade.className = "fade";
  stage.append(fade);
  layers.push({ type: "fade", el: fade, kf: spec.fade });
  await document.fonts.ready;
  return cues(spec);
};

window.renderFrame = async (t) => {
  const { W, H } = SPEC;
  const decodes = [];
  for (const L of layers) {
    if (L.type === "bg") {
      drawBackground(ctx, W, H, t, sample(L.kf, t, { o: 1, z: 1, core: 1, strands: 1 }));
      continue;
    }
    if (L.type === "fade") {
      const { o } = sample(L.kf, t, { o: 0 });
      L.el.style.opacity = o;
      continue;
    }
    const on = t >= L.t0 && t <= L.t1;
    L.el.style.display = on ? "" : "none";
    if (!on) continue;
    const local = t - L.t0;
    if (L.type === "clip") {
      const p = sample(L.kf ?? [], t, { o: 1, s: 1, x: 0, y: 0, rx: 0, ry: 0, blur: 0, radius: 0, glow: 0, dim: 0 });
      const srcT = L.src + local * (L.rate ?? 1);
      const name = frameAt(L.meta, srcT);
      if (name !== L.current) {
        L.current = name;
        L.img.src = `/__trailer/clips/${L.clip}/${name}`;
        decodes.push(L.img.decode().catch(() => {}));
      }
      L.el.style.opacity = p.o;
      L.el.style.transform = `perspective(2400px) translate(${p.x}px, ${p.y}px) rotateX(${p.rx}deg) rotateY(${p.ry}deg) scale(${p.s})`;
      L.el.style.filter = p.blur > 0.05 || p.dim > 0.01 ? `blur(${p.blur}px) brightness(${1 - p.dim})` : "none";
      L.el.style.borderRadius = p.radius + "px";
      const glow = L.glow ?? C.accent;
      L.el.style.boxShadow =
        p.glow > 0.01
          ? `0 0 0 1px rgba(255,255,255,${0.12 * p.glow}), 0 30px 90px rgba(0,0,0,${0.6 * p.glow}), 0 0 70px ${glow}${Math.round(
              p.glow * 70,
            )
              .toString(16)
              .padStart(2, "0")}`
          : "none";
    } else if (L.type === "text") {
      ANIM[L.anim ?? "rise"](L.el, local, L.t1 - L.t0, L.opts ?? {});
    } else if (L.type === "scrim") {
      const { o } = sample(L.kf ?? [[0, { o: 1 }]], local, { o: 1 });
      L.el.style.opacity = o * smooth(0, 0.6, local) * (1 - smooth(L.t1 - L.t0 - 0.6, L.t1 - L.t0, local));
    }
  }
  await Promise.all(decodes);
  await new Promise((r) => requestAnimationFrame(() => r()));
};

// ---------------------------------------------------------------------------------------------
// The edits. Times are seconds in the output; `src` is the time in the recorded clip.

const SITE = "mcu-explorer-devnix.vercel.app";
const REPO = "github.com/devnixbyte/mcu-explorer";

/** A caption block: eyebrow, headline (with an <em> accent), optional detail. */
const caption = (t0, t1, eyebrow, head, sub, extra = {}) => ({
  type: "text",
  anim: "rise",
  t0,
  t1,
  cls: "caption " + (extra.cls ?? ""),
  html: `<div class="eyebrow">${eyebrow}</div><div class="head">${head}</div>${sub ? `<div class="sub" data-delay="0.25">${sub}</div>` : ""}`,
  opts: { inDur: 0.8, outDur: 0.5 },
  style: extra.style,
});
const scrim = (t0, t1, cls = "") => ({ type: "scrim", t0, t1, cls });

/** Footage entering as a floating card that settles into full frame (and the reverse on exit). */
function cardIn(t, d = 1.0, from = {}) {
  return [
    [t, { o: 0, s: 0.84, ry: -9, rx: 4, radius: 22, glow: 1, blur: 6, ...from }],
    [t + d * 0.45, { o: 1, blur: 0 }],
    [t + d, { s: 1, ry: 0, rx: 0, radius: 0, glow: 0 }],
  ];
}
function cardOut(t, d = 0.8) {
  return [
    [t, { s: 1, o: 1, radius: 0, glow: 0, ry: 0, blur: 0 }],
    [t + d, { s: 0.9, o: 0, radius: 22, glow: 0.8, ry: 7, blur: 4 }],
  ];
}
const xfade = (t, d = 0.45) => [
  [t, { o: 0 }],
  [t + d, { o: 1 }],
];

const endCard = (t0, t1, vertical = false) => [
  {
    type: "text",
    anim: "rise",
    t0,
    t1,
    cls: "endcard" + (vertical ? " v" : ""),
    html: `<div class="logo"><span class="badge">MCU</span><span>EXPLORER</span></div>
      <div class="name" data-delay="0.15">The Marvel multiverse, <em>mapped</em></div>
      <div class="desc" data-delay="0.3">Films, series, characters and family trees, every link sourced</div>
      <div class="links" data-delay="0.55"><div><span class="k">Explore</span>${SITE}</div><div><span class="k">Source</span>${REPO}</div></div>
      <div class="by" data-delay="0.75">Made by <b>devnix</b></div>
      <div class="fine" data-delay="0.9">Unofficial fan project · Not affiliated with Marvel Studios or Disney</div>`,
    opts: { inDur: 0.9, outDur: 0.01 },
  },
];

const statement = (t0, t1, html, extra = {}) => ({
  type: "text",
  anim: "title",
  t0,
  t1,
  cls: "closing " + (extra.cls ?? ""),
  html,
  opts: { inDur: 1.1, outDur: 0.6, ...(extra.opts ?? {}) },
});

// The phone triptych: three phones side by side, the outer two turned slightly inward.
const TRIO = { w: 430, top: 236, gap: 500 };
const trio = (clip, src, t0, t1, i, rate = 1) => {
  const x = (i - 1) * TRIO.gap;
  const ry = (1 - i) * 10;
  const d = i * 0.16;
  return {
    type: "clip",
    clip,
    src,
    rate,
    t0: t0 + d,
    t1,
    w: TRIO.w,
    top: TRIO.top,
    glow: "#e54855",
    kf: [
      [0, { radius: 34, glow: 1, x }],
      [t0 + d, { o: 0, s: 0.86, y: 60, ry: ry * 1.8, blur: 8 }],
      [t0 + d + 0.5, { o: 1, blur: 0 }],
      [t0 + d + 0.9, { s: 1, y: 0, ry }],
      [t1 - 0.7, { o: 1, s: 1.02, y: -6, blur: 0 }],
      [t1, { o: 0, s: 0.94, blur: 6 }],
    ],
  };
};

const TRAILER = {
  W: 1920,
  H: 1080,
  duration: 120,
  fade: [
    [0, { o: 1 }],
    [0.6, { o: 0 }],
    [119.1, { o: 0 }],
    [120, { o: 1 }],
  ],
  cues: [
    { type: "hit", t: 0.7, soft: true },
    { type: "rise", t: 5.4, until: 7.2 },
    { type: "hit", t: 7.2 },
    { type: "whoosh", t: 12.2 },
    { type: "whoosh", t: 17.4 },
    { type: "whoosh", t: 33.6 },
    { type: "whoosh", t: 42.0 },
    { type: "whoosh", t: 50.4 },
    { type: "whoosh", t: 58.8 },
    { type: "whoosh", t: 64.8 },
    { type: "whoosh", t: 84.0 },
    { type: "whoosh", t: 92.4 },
    { type: "whoosh", t: 101.6 },
    { type: "rise", t: 106.2, until: 108.0 },
    { type: "hit", t: 108.0 },
    { type: "hit", t: 109.4, soft: true },
    { type: "hit", t: 113.8, soft: true },
  ],
  sections: {
    intro: [0, 12],
    loader: [12, 17.4],
    map: [17.4, 33.6],
    project: [33.6, 42],
    timeline: [42, 50.4],
    data: [50.4, 58.8],
    earths: [58.8, 64.8],
    legacy: [64.8, 84],
    tools: [84, 92.4],
    watch: [92.4, 101.6],
    mobile: [101.6, 108],
    outro: [108, 120],
  },
  layers: [
    {
      type: "bg",
      kf: [
        [0, { o: 0, z: 1, core: 0.5 }],
        [1.6, { o: 1, core: 0.8 }],
        [7.0, { z: 1.08, core: 0.8 }],
        [7.4, { core: 1.25 }],
        [9.0, { core: 1 }],
        [11.4, { z: 1.22, o: 1 }],
        [12.8, { z: 3.4, o: 0 }],
        [33.2, { o: 0, z: 1.3 }],
        [33.8, { o: 0.7, z: 1.15 }],
        [70.0, { o: 0.7, z: 1.25 }],
        [101.2, { o: 0.7, z: 1.1 }],
        [102.2, { o: 0.95, z: 1.0 }],
        [107.6, { o: 0.95, z: 1.06 }],
        [108.4, { o: 0.7 }],
        [113.0, { o: 0.7, z: 1, core: 1 }],
        [115.0, { o: 1, z: 1.12, core: 0.3 }],
      ],
    },

    // 1 · Cold open
    statement(0.8, 4.0, `<span>ONE </span><span class="acc">MULTIVERSE.</span>`, { cls: "mid" }),
    statement(3.9, 7.0, `<span>COUNTLESS </span><span class="acc">STORIES.</span>`, { cls: "mid" }),
    {
      type: "text",
      anim: "title",
      t0: 7.15,
      t1: 12.2,
      cls: "hero",
      html: `<span>MCU </span><span class="acc">EXPLORER</span>`,
      opts: { inDur: 1.2, outDur: 0.6 },
    },
    {
      type: "text",
      anim: "track",
      t0: 8.0,
      t1: 12.2,
      cls: "tagline",
      html: "THE MARVEL MULTIVERSE, MAPPED",
      opts: { inDur: 1.4, outDur: 0.6 },
    },
    {
      type: "text",
      anim: "rise",
      t0: 8.9,
      t1: 12.2,
      cls: "descriptor",
      html: "Every film, series and family tree in one interactive guide",
      opts: { outDur: 0.6 },
    },

    // 2 · Into the site: its own loading screen hands over to the map
    {
      type: "clip",
      clip: "loader",
      src: 0.7,
      t0: 12.0,
      t1: 17.8,
      kf: [
        [12.0, { o: 0, s: 1.25, blur: 16 }],
        [12.9, { o: 1, blur: 0 }],
        [13.8, { s: 1.0 }],
      ],
    },

    // 3 · The multiverse map
    {
      type: "clip",
      clip: "graph",
      src: 1.0,
      t0: 17.4,
      t1: 22.6,
      kf: [...xfade(17.4, 0.5), [17.4, { s: 1.0 }], [22.6, { s: 1.03 }]],
    },
    {
      type: "clip",
      clip: "graph",
      src: "mark:endgame:-1.6",
      t0: 22.4,
      t1: 26.8,
      kf: [...xfade(22.4), [22.4, { s: 1.0 }], [26.8, { s: 1.025 }]],
    },
    {
      type: "clip",
      clip: "graph",
      src: "mark:no-way-home:-1.4",
      t0: 26.6,
      t1: 34.2,
      kf: [...xfade(26.6), [26.6, { s: 1.0 }], [33.2, { s: 1.05 }], ...cardOut(33.4)],
    },
    scrim(18.0, 33.4),
    caption(
      18.3,
      22.2,
      "The multiverse map",
      "Every film and series, <em>mapped</em>",
      "141 projects · 18 universes · 239 connections",
    ),
    caption(
      22.8,
      26.4,
      "Story connections",
      "Select a project to trace <em>what leads in and out</em>",
      "Avengers: Endgame · story links, timeline position and sources",
    ),
    caption(
      27.0,
      33.2,
      "Across continuities",
      "Follow the <em>crossovers</em>",
      "Spider-Man, the X-Men and the multiverse, linked by the films that cross over",
    ),

    // 4 · A project page
    {
      type: "clip",
      clip: "project",
      src: 0.4,
      t0: 33.4,
      t1: 42.4,
      rate: 1.12,
      kf: [...cardIn(33.4, 1.0, { ry: 9 }), [34.4, { s: 1 }], [41.4, { s: 1.03 }], ...cardOut(41.6)],
    },
    scrim(34.2, 41.6),
    caption(
      34.5,
      37.9,
      "Every project",
      "The details, <em>with their sources</em>",
      "Release, runtime, director, and a canon classification for each",
    ),
    caption(
      38.3,
      41.5,
      "What connects",
      "What leads in, <em>what comes after</em>",
      "Story links drawn from the films and series themselves",
    ),

    // 5 · Timeline
    {
      type: "clip",
      clip: "timeline",
      src: 0.6,
      rate: 1.15,
      t0: 41.8,
      t1: 50.8,
      kf: [...cardIn(41.8), [42.8, { s: 1 }], [49.8, { s: 1.03 }], ...cardOut(50.0)],
    },
    scrim(42.6, 50.0),
    caption(42.8, 46.2, "The timeline", "Release order…", "Posters, release dates, and what to watch before and after"),
    caption(46.6, 49.9, "The timeline", "…or the <em>chronological</em> story", "Switch order in one click"),

    // 6 · Database and characters
    {
      type: "clip",
      clip: "projects",
      src: 0.6,
      t0: 50.2,
      t1: 52.8,
      kf: [...cardIn(50.2, 1.0, { ry: -9 }), [52.8, { s: 1.02 }]],
    },
    {
      type: "clip",
      clip: "projects",
      src: 5.0,
      t0: 52.6,
      t1: 55.0,
      kf: [...xfade(52.6), [52.6, { s: 1.0 }], [55, { s: 1.02 }]],
    },
    {
      type: "clip",
      clip: "characters",
      src: 3.2,
      t0: 54.8,
      t1: 56.8,
      kf: [...xfade(54.8), [54.8, { s: 1.02 }], [56.8, { s: 1.0 }]],
    },
    {
      type: "clip",
      clip: "characters",
      src: 7.6,
      t0: 56.6,
      t1: 59.2,
      kf: [...xfade(56.6), [56.6, { s: 1.0 }], [58.2, { s: 1.025 }], ...cardOut(58.4)],
    },
    scrim(51.0, 58.4),
    caption(
      51.2,
      54.6,
      "The database",
      "141 films, series <em>and specials</em>",
      "Each with a status, a canon classification and its sources",
    ),
    caption(
      55.0,
      58.3,
      "Characters",
      "102 characters, <em>every universe</em>",
      "Appearances, status and where each one belongs",
    ),

    // 7 · Earths
    {
      type: "clip",
      clip: "earths",
      src: 0.6,
      rate: 1.3,
      t0: 58.6,
      t1: 65.0,
      kf: [...cardIn(58.6, 1.0, { ry: 9 }), [59.6, { s: 1 }], [63.8, { s: 1.03 }], ...cardOut(64.2)],
    },
    scrim(59.4, 64.2),
    caption(
      59.6,
      64.1,
      "Earth designations",
      "Every Earth number, <em>sourced</em>",
      "20 universes audited, and 13 Earths from the Spider-Verse films",
    ),

    // 8 · Family trees
    {
      type: "clip",
      clip: "legacy",
      src: 0.4,
      t0: 64.6,
      t1: 68.4,
      kf: [...cardIn(64.6, 1.0, { ry: -9 }), [65.6, { s: 1 }], [68.4, { s: 1.02 }]],
    },
    {
      type: "clip",
      clip: "legacy",
      src: "mark:family:-0.9",
      t0: 68.2,
      t1: 84.2,
      kf: [...xfade(68.2), [68.2, { s: 1.0 }], [83.0, { s: 1.035 }], ...cardOut(83.4)],
    },
    scrim(65.4, 83.4),
    caption(
      65.6,
      69.4,
      "Legacy &amp; Lineage",
      "23 family trees, <em>106 characters</em>",
      "Seven continuities, kept strictly apart",
    ),
    caption(
      69.9,
      74.6,
      "Family trees",
      "Generations, marriages <em>and adoptions</em>",
      "Every relationship linked to the film or series that shows it",
    ),
    caption(
      75.2,
      83.3,
      "Trace the bloodline",
      "Ancestors and descendants, <em>in one click</em>",
      "Loki: born to Laufey, raised by Odin and Frigga",
    ),

    // 9 · Connection finder
    {
      type: "clip",
      clip: "lineageTools",
      src: 1.4,
      rate: 1.1,
      t0: 83.8,
      t1: 89.2,
      kf: [...cardIn(83.8, 1.0, { ry: 9 }), [84.8, { s: 1 }], [89.2, { s: 1.02 }]],
    },
    {
      type: "clip",
      clip: "lineageTools",
      src: "mark:show:-0.7",
      t0: 89.0,
      t1: 92.8,
      kf: [...xfade(89.0), [89.0, { s: 1.0 }], [91.8, { s: 1.03 }], ...cardOut(92.0)],
    },
    scrim(84.6, 92.0),
    caption(
      84.8,
      88.8,
      "Find a connection",
      "How are two characters <em>related?</em>",
      "Love → Thor → Odin → Bor: three steps, each shown on screen",
    ),
    caption(89.3, 91.9, "Find a connection", "…and see the path <em>in the tree</em>", ""),

    // 10 · Watch Guide
    {
      type: "clip",
      clip: "watch",
      src: 3.0,
      t0: 92.2,
      t1: 97.6,
      kf: [...cardIn(92.2, 1.0, { ry: -9 }), [93.2, { s: 1 }], [97.6, { s: 1.02 }]],
    },
    {
      type: "clip",
      clip: "watch",
      src: "mark:watched:-1.6",
      t0: 97.4,
      t1: 102.0,
      kf: [...xfade(97.4), [97.4, { s: 1.0 }], [100.8, { s: 1.03 }], ...cardOut(101.2)],
    },
    scrim(93.0, 101.2),
    caption(
      93.2,
      97.0,
      "Watch Guide",
      "A watch plan for <em>any goal</em>",
      "Built from confirmed story connections, never fan theories",
    ),
    caption(
      97.6,
      101.1,
      "Watch Guide",
      "Track your <em>progress</em>",
      "Saved in your browser · pick up where you left off",
    ),

    // 11 · On any screen
    trio("mGraph", 1.4, 101.6, 108.2, 0, 1.1),
    trio("mLegacy", 1.6, 101.6, 108.2, 1, 1.0),
    trio("mWatch", 2.4, 101.6, 108.2, 2, 1.0),
    caption(102.2, 107.6, "On any screen", "Made for your <em>phone</em> too", "", { cls: "top" }),

    // 12 · Closing
    {
      type: "clip",
      clip: "graphOut",
      src: 0.3,
      t0: 107.8,
      t1: 120,
      kf: [
        [107.8, { o: 0, s: 1.1, blur: 8 }],
        [108.6, { o: 1, blur: 0, s: 1.04 }],
        [113.0, { s: 1.0, dim: 0, blur: 0 }],
        [114.6, { dim: 0.74, blur: 6, s: 0.97 }],
      ],
    },
    scrim(108.4, 113.6, "center"),
    statement(108.1, 113.6, `<span>EXPLORE EVERY </span><span class="acc">UNIVERSE.</span>`),
    statement(109.4, 113.6, `<span>DISCOVER EVERY </span><span class="acc">CONNECTION.</span>`, { cls: "two" }),
    ...endCard(113.8, 120),
  ],
};

const SHORT = {
  W: 1920,
  H: 1080,
  duration: 25,
  fade: [
    [0, { o: 1 }],
    [0.35, { o: 0 }],
    [24.4, { o: 0 }],
    [25, { o: 1 }],
  ],
  cues: [
    { type: "hit", t: 0.45 },
    { type: "whoosh", t: 2.8 },
    { type: "whoosh", t: 8.6 },
    { type: "whoosh", t: 14.6 },
    { type: "whoosh", t: 17.4 },
    { type: "rise", t: 19.6, until: 20.6 },
    { type: "hit", t: 20.6 },
    { type: "hit", t: 22.4, soft: true },
  ],
  sections: {
    intro: [0, 3],
    map: [3, 8.6],
    legacy: [8.6, 14.6],
    timeline: [14.6, 16.0],
    data: [16.0, 17.4],
    watch: [17.4, 20.6],
    outro: [20.6, 25],
  },
  layers: [
    {
      type: "bg",
      kf: [
        [0, { o: 0.4, z: 1.05 }],
        [0.6, { o: 1 }],
        [2.4, { z: 1.2 }],
        [3.4, { z: 3.0, o: 0 }],
        [8.0, { o: 0, z: 1.2 }],
        [8.6, { o: 0.7, z: 1.1 }],
        [20.4, { o: 0.7, z: 1, core: 1 }],
        [22.4, { o: 1, z: 1.1, core: 0.3 }],
      ],
    },
    {
      type: "text",
      anim: "title",
      t0: 0.3,
      t1: 3.0,
      cls: "hero",
      html: `<span>MCU </span><span class="acc">EXPLORER</span>`,
      opts: { inDur: 0.9, outDur: 0.4 },
    },
    {
      type: "text",
      anim: "track",
      t0: 0.9,
      t1: 3.0,
      cls: "tagline",
      html: "THE MARVEL MULTIVERSE, MAPPED",
      opts: { inDur: 1.0, outDur: 0.4 },
    },
    {
      type: "text",
      anim: "rise",
      t0: 1.4,
      t1: 3.0,
      cls: "descriptor",
      html: "Every film, series and family tree in one interactive guide",
      opts: { outDur: 0.4 },
    },

    // Map
    {
      type: "clip",
      clip: "graph",
      src: 1.6,
      rate: 1.3,
      t0: 2.8,
      t1: 6.0,
      kf: [
        [2.8, { o: 0, s: 1.14, blur: 14 }],
        [3.6, { o: 1, blur: 0, s: 1 }],
      ],
    },
    {
      type: "clip",
      clip: "graph",
      src: "mark:endgame:-1.2",
      t0: 5.8,
      t1: 9.0,
      kf: [...xfade(5.8, 0.35), [5.8, { s: 1 }], [8.2, { s: 1.03 }], ...cardOut(8.4, 0.6)],
    },
    scrim(3.4, 8.4),
    caption(
      3.6,
      5.9,
      "The multiverse map",
      "Every film and series, <em>mapped</em>",
      "141 projects · 18 universes · 239 connections",
    ),
    caption(
      6.1,
      8.3,
      "Story connections",
      "Trace <em>what leads in and out</em>",
      "Select any project to follow its links",
    ),

    // Family trees
    {
      type: "clip",
      clip: "legacy",
      src: "mark:family:-0.6",
      rate: 1.55,
      t0: 8.4,
      t1: 14.8,
      kf: [...cardIn(8.4, 0.7, { ry: 9 }), [9.1, { s: 1 }], [14.0, { s: 1.03 }], ...cardOut(14.2, 0.6)],
    },
    scrim(9.0, 14.2),
    caption(
      9.2,
      14.1,
      "Legacy &amp; Lineage",
      "23 family trees, <em>traced</em>",
      "Seven continuities, every relationship sourced",
    ),

    // Timeline and characters
    { type: "clip", clip: "timeline", src: 4.8, rate: 1.2, t0: 14.4, t1: 16.2, kf: [...cardIn(14.4, 0.7, { ry: -9 })] },
    {
      type: "clip",
      clip: "characters",
      src: 3.4,
      t0: 15.9,
      t1: 17.8,
      kf: [...xfade(15.9, 0.35), ...cardOut(17.2, 0.6)],
    },
    scrim(14.8, 17.2),
    caption(
      14.9,
      17.1,
      "Timeline · characters",
      "141 projects · <em>102 characters</em>",
      "Release or story order, and where everyone belongs",
    ),

    // Watch Guide
    { type: "clip", clip: "watch", src: 5.4, t0: 17.4, t1: 19.1, kf: [...cardIn(17.4, 0.7, { ry: 9 })] },
    {
      type: "clip",
      clip: "watch",
      src: "mark:watched:-0.8",
      t0: 18.8,
      t1: 20.9,
      kf: [...xfade(18.8, 0.35), [20.1, { o: 1, s: 1, blur: 0 }], [20.9, { o: 0, s: 1.12, blur: 10 }]],
    },
    scrim(17.8, 20.3),
    caption(17.9, 20.3, "Watch Guide", "A watch plan for <em>any goal</em>", "Track your progress as you go"),

    // Closing
    {
      type: "clip",
      clip: "graphOut",
      src: 3.6,
      t0: 20.5,
      t1: 25,
      kf: [
        [20.5, { o: 0, s: 1.08, blur: 8 }],
        [21.1, { o: 1, blur: 0, s: 1.02 }],
        [22.0, { dim: 0, blur: 0 }],
        [23.0, { dim: 0.74, blur: 6, s: 0.97 }],
      ],
    },
    scrim(20.8, 22.6, "center"),
    {
      type: "text",
      anim: "title",
      t0: 20.7,
      t1: 22.6,
      cls: "closing",
      html: `<span>EXPLORE EVERY </span><span class="acc">UNIVERSE.</span>`,
      opts: { inDur: 0.8, outDur: 0.4 },
    },
    {
      type: "text",
      anim: "title",
      t0: 21.2,
      t1: 22.6,
      cls: "closing two",
      html: `<span>DISCOVER EVERY </span><span class="acc">CONNECTION.</span>`,
      opts: { inDur: 0.8, outDur: 0.4 },
    },
    ...endCard(22.5, 25),
  ],
};

// Vertical: phone footage as a card inside the safe area; captions above it.
const PHONE = { w: 780, top: 400 };
const phoneIn = (t, d = 0.8) => [
  [t, { o: 0, s: 0.9, rx: 6, blur: 6, radius: 44, glow: 1 }],
  [t + d * 0.5, { o: 1, blur: 0 }],
  [t + d, { s: 1, rx: 0 }],
];
const phoneOut = (t, d = 0.6) => [
  [t, { o: 1, s: 1, blur: 0 }],
  [t + d, { o: 0, s: 0.94, blur: 5 }],
];
const card = { radius: 44, glow: 1 };
const vcap = (t0, t1, eyebrow, head) => caption(t0, t1, eyebrow, head, "", { cls: "v" });

const VERTICAL = {
  W: 1080,
  H: 1920,
  duration: 25,
  fade: [
    [0, { o: 1 }],
    [0.35, { o: 0 }],
    [24.4, { o: 0 }],
    [25, { o: 1 }],
  ],
  cues: [
    { type: "hit", t: 0.45 },
    { type: "whoosh", t: 2.8 },
    { type: "whoosh", t: 8.4 },
    { type: "whoosh", t: 13.6 },
    { type: "whoosh", t: 17.2 },
    { type: "rise", t: 20.4, until: 21.4 },
    { type: "hit", t: 21.4 },
  ],
  sections: {
    intro: [0, 3],
    map: [3, 8.4],
    legacy: [8.4, 13.6],
    timeline: [13.6, 15.4],
    data: [15.4, 17.2],
    watch: [17.2, 21.4],
    outro: [21.4, 25],
  },
  layers: [
    {
      type: "bg",
      kf: [
        [0, { o: 0.4, z: 1.05 }],
        [0.6, { o: 1 }],
        [2.6, { z: 1.2 }],
        [3.4, { o: 0.75, z: 1.3 }],
        [21.0, { o: 0.75, z: 1.1, core: 1 }],
        [22.4, { o: 1, z: 1.15, core: 0.25 }],
      ],
    },
    {
      type: "text",
      anim: "title",
      t0: 0.3,
      t1: 3.1,
      cls: "hero v",
      html: `<span>MCU</span><br><span class="acc">EXPLORER</span>`,
      opts: { inDur: 0.9, outDur: 0.4 },
    },
    {
      type: "text",
      anim: "track",
      t0: 0.9,
      t1: 3.1,
      cls: "tagline v",
      html: "THE MARVEL<br>MULTIVERSE, MAPPED",
      opts: { inDur: 1.0, outDur: 0.4, from: 0.5, to: 0.24 },
    },

    {
      type: "clip",
      clip: "mGraph",
      src: 1.0,
      t0: 2.9,
      t1: 8.6,
      w: PHONE.w,
      top: PHONE.top,
      kf: [[0, card], ...phoneIn(2.9), ...phoneOut(8.0)],
    },
    vcap(3.2, 5.8, "The multiverse map", "Every Marvel film and series, <em>mapped</em>"),
    vcap(6.0, 8.1, "Story connections", "Tap a project to trace its <em>connections</em>"),

    {
      type: "clip",
      clip: "mLegacy",
      src: 0.4,
      t0: 8.2,
      t1: 13.8,
      w: PHONE.w,
      top: PHONE.top,
      kf: [[0, card], ...phoneIn(8.2), ...phoneOut(13.2)],
    },
    vcap(8.4, 13.3, "Legacy &amp; Lineage", "23 family trees, <em>every continuity</em>"),

    {
      type: "clip",
      clip: "mTimeline",
      src: 1.4,
      rate: 1.3,
      t0: 13.4,
      t1: 15.6,
      w: PHONE.w,
      top: PHONE.top,
      kf: [[0, card], ...phoneIn(13.4)],
    },
    {
      type: "clip",
      clip: "mCharacters",
      src: 1.2,
      rate: 1.3,
      t0: 15.3,
      t1: 17.4,
      w: PHONE.w,
      top: PHONE.top,
      kf: [[0, card], ...xfade(15.3, 0.35), ...phoneOut(16.9, 0.5)],
    },
    vcap(13.6, 17.0, "Timeline · characters", "141 projects, <em>102 characters</em>"),

    {
      type: "clip",
      clip: "mWatch",
      src: 1.2,
      t0: 17.0,
      t1: 21.4,
      w: PHONE.w,
      top: PHONE.top,
      kf: [[0, card], ...phoneIn(17.0), ...phoneOut(20.9, 0.5)],
    },
    vcap(17.2, 21.0, "Watch Guide", "Plan what to watch, <em>track your progress</em>"),

    ...endCard(21.4, 25, true),
  ],
};

window.SPECS = { trailer: TRAILER, short: SHORT, vertical: VERTICAL };
