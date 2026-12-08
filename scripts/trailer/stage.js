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
  for (const L of spec.layers) {
    if (L.type !== "clip") continue;
    const meta = clipMeta[L.clip];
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
      layers.push({ ...L, el: wrap, img, meta, src: L.src ?? 0, current: null });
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

const SITE = "mcu-universe-explorer.vercel.app";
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
      <div class="name" data-delay="0.15">Marvel <em>Universe</em> Explorer</div>
      <div class="desc" data-delay="0.3">An interactive map of every Marvel film and series</div>
      <div class="links" data-delay="0.55"><div><span class="k">Explore</span>${SITE}</div><div><span class="k">Source</span>${REPO}</div></div>
      <div class="fine" data-delay="0.8">Unofficial fan project · Not affiliated with Marvel Studios or Disney</div>`,
    opts: { inDur: 0.9, outDur: 0.01 },
  },
];

const TRAILER = {
  W: 1920,
  H: 1080,
  duration: 60,
  fade: [
    [0, { o: 1 }],
    [0.5, { o: 0 }],
    [59.2, { o: 0 }],
    [60, { o: 1 }],
  ],
  cues: [
    { type: "rise", t: 0.2, until: 1.2 },
    { type: "hit", t: 1.2 },
    { type: "whoosh", t: 5.4 },
    { type: "whoosh", t: 17.2 },
    { type: "whoosh", t: 26.4 },
    { type: "whoosh", t: 36.6 },
    { type: "rise", t: 45.2, until: 47.0 },
    { type: "hit", t: 47.0 },
    { type: "hit", t: 48.25, soft: true },
    { type: "hit", t: 53.4, soft: true },
  ],
  sections: {
    intro: [0, 6],
    map: [6, 17.6],
    timeline: [17.6, 26.8],
    data: [26.8, 37],
    watch: [37, 47],
    outro: [47, 60],
  },
  layers: [
    {
      type: "bg",
      kf: [
        [0, { o: 0, z: 1, core: 0.6 }],
        [1.4, { o: 1, core: 1 }],
        [4.8, { z: 1.18 }],
        [6.4, { z: 3.2, o: 0 }],
        [17.0, { o: 0, z: 1.3 }],
        [17.8, { o: 0.75, z: 1.15 }],
        [19.0, { o: 0.75 }],
        [26.2, { o: 0.75 }],
        [26.8, { o: 0.7 }],
        [36.4, { o: 0.7 }],
        [47.4, { o: 0.7, z: 1 }],
        [53.0, { o: 0.7, core: 1 }],
        [55.0, { o: 1, z: 1.12, core: 0.3 }],
      ],
    },

    // 1 · Introduction
    {
      type: "text",
      anim: "title",
      t0: 1.1,
      t1: 5.5,
      cls: "hero",
      html: `<span>MARVEL </span><span class="acc">UNIVERSE</span><span> EXPLORER</span>`,
    },
    { type: "text", anim: "track", t0: 2.5, t1: 5.5, cls: "tagline", html: "ONE MULTIVERSE. COUNTLESS STORIES." },
    {
      type: "text",
      anim: "rise",
      t0: 3.4,
      t1: 5.5,
      cls: "descriptor",
      html: "An interactive map of every Marvel film and series",
    },

    // 2 · The multiverse map
    {
      type: "clip",
      clip: "graph",
      src: 1.0,
      t0: 5.5,
      t1: 10.6,
      kf: [
        [5.5, { o: 0, s: 1.14, blur: 14 }],
        [6.5, { o: 1, blur: 0 }],
        [7.2, { s: 1.0 }],
        [10.6, { s: 1.03 }],
      ],
    },
    {
      type: "clip",
      clip: "graph",
      src: 7.9,
      t0: 10.2,
      t1: 14.6,
      kf: [...xfade(10.2), [10.2, { s: 1.0 }], [14.6, { s: 1.025 }]],
    },
    {
      type: "clip",
      clip: "graph",
      src: 12.6,
      t0: 14.2,
      t1: 18.2,
      kf: [...xfade(14.2), [14.2, { s: 1.0 }], [16.9, { s: 1.03 }], ...cardOut(17.2)],
    },
    scrim(6.4, 17.2),
    caption(
      6.6,
      10.1,
      "The multiverse map",
      "Every film and series, <em>mapped</em>",
      "141 projects · 18 universes · 252 connections",
    ),
    caption(
      10.9,
      14.0,
      "Story connections",
      "Select a project to trace <em>what leads in and out</em>",
      "Avengers: Endgame · story links, timeline position and sources",
    ),
    caption(
      14.6,
      17.1,
      "Across continuities",
      "Follow the <em>crossovers</em>",
      "No Way Home links the Raimi, Webb and Sony Spider-Man universes",
    ),

    // 3 · Timeline
    {
      type: "clip",
      clip: "timeline",
      src: 0.6,
      t0: 17.4,
      t1: 27.2,
      kf: [...cardIn(17.4), [18.4, { s: 1 }], [26.2, { s: 1.03 }], ...cardOut(26.4)],
    },
    scrim(18.2, 26.4),
    caption(18.4, 22.0, "The timeline", "Release order…", "Posters, release dates, and what to watch before and after"),
    caption(
      22.7,
      26.3,
      "The timeline",
      "…or the <em>chronological</em> story",
      "Switch order in one click: in-universe, theatrical, essential only",
    ),

    // 4 · Projects and characters
    {
      type: "clip",
      clip: "projects",
      src: 0.4,
      t0: 26.6,
      t1: 29.6,
      kf: [...cardIn(26.6, 1.0, { ry: 9 }), [29.6, { s: 1.02 }]],
    },
    {
      type: "clip",
      clip: "projects",
      src: 5.2,
      t0: 29.3,
      t1: 32.0,
      kf: [...xfade(29.3), [29.3, { s: 1.0 }], [32, { s: 1.02 }]],
    },
    {
      type: "clip",
      clip: "characters",
      src: 3.2,
      t0: 31.7,
      t1: 34.5,
      kf: [...xfade(31.7), [31.7, { s: 1.02 }], [34.5, { s: 1.0 }]],
    },
    {
      type: "clip",
      clip: "characters",
      src: 7.6,
      t0: 34.2,
      t1: 37.4,
      kf: [...xfade(34.2), [34.2, { s: 1.0 }], [36.4, { s: 1.025 }], ...cardOut(36.6)],
    },
    scrim(27.2, 36.6),
    caption(
      27.4,
      31.6,
      "The database",
      "141 films, series <em>and specials</em>",
      "Each with a status, a canon classification and its sources",
    ),
    caption(
      32.0,
      36.5,
      "Characters",
      "86 characters, <em>every universe</em>",
      "Portraits, appearances and where each one belongs",
    ),

    // 5 · Watch Guide
    {
      type: "clip",
      clip: "watch",
      src: 2.6,
      t0: 36.8,
      t1: 47.4,
      kf: [
        ...cardIn(36.8, 1.0, { ry: -9 }),
        [37.8, { s: 1 }],
        [46.4, { s: 1.03 }],
        [46.6, { o: 1, s: 1.03, blur: 0 }],
        [47.4, { o: 0, s: 1.12, blur: 10 }],
      ],
    },
    scrim(37.6, 46.6),
    caption(
      37.8,
      40.8,
      "Watch Guide",
      "A watch plan for <em>any goal</em>",
      "Built from confirmed story connections, never fan theories",
    ),
    caption(
      41.1,
      44.1,
      "Watch Guide",
      "Essential, recommended, <em>optional</em>",
      "Every title graded by how much it matters to your goal",
    ),
    caption(
      44.4,
      46.6,
      "Watch Guide",
      "Track your <em>progress</em>",
      "Saved in your browser · pick up where you left off",
    ),

    // 6 · Closing
    {
      type: "clip",
      clip: "graphOut",
      src: 0.3,
      t0: 47.0,
      t1: 60,
      kf: [
        [47.0, { o: 0, s: 1.1, blur: 8 }],
        [47.8, { o: 1, blur: 0, s: 1.04 }],
        [53.0, { s: 1.0, dim: 0, blur: 0 }],
        [54.6, { dim: 0.72, blur: 5, s: 0.97 }],
      ],
    },
    scrim(47.8, 53.4, "center"),
    {
      type: "text",
      anim: "title",
      t0: 48.25,
      t1: 53.4,
      cls: "closing",
      html: `<span>EXPLORE EVERY </span><span class="acc">UNIVERSE.</span>`,
      opts: { inDur: 1.1, outDur: 0.6 },
    },
    {
      type: "text",
      anim: "title",
      t0: 49.7,
      t1: 53.4,
      cls: "closing two",
      html: `<span>DISCOVER EVERY </span><span class="acc">CONNECTION.</span>`,
      opts: { inDur: 1.1, outDur: 0.6 },
    },
    ...endCard(53.8, 60),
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
    { type: "whoosh", t: 2.7 },
    { type: "whoosh", t: 10.6 },
    { type: "whoosh", t: 13.8 },
    { type: "whoosh", t: 17.1 },
    { type: "rise", t: 19.6, until: 20.6 },
    { type: "hit", t: 20.6 },
    { type: "hit", t: 22.4, soft: true },
  ],
  sections: {
    intro: [0, 3],
    map: [3, 11],
    timeline: [11, 14.2],
    data: [14.2, 17.4],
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
        [10.6, { o: 0, z: 1.2 }],
        [11.2, { o: 0.7, z: 1.1 }],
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
      html: `<span>MARVEL </span><span class="acc">UNIVERSE</span><span> EXPLORER</span>`,
      opts: { inDur: 0.9, outDur: 0.4 },
    },
    {
      type: "text",
      anim: "track",
      t0: 0.9,
      t1: 3.0,
      cls: "tagline",
      html: "ONE MULTIVERSE. COUNTLESS STORIES.",
      opts: { inDur: 1.0, outDur: 0.4 },
    },
    {
      type: "text",
      anim: "rise",
      t0: 1.4,
      t1: 3.0,
      cls: "descriptor",
      html: "An interactive map of every Marvel film and series",
      opts: { outDur: 0.4 },
    },

    {
      type: "clip",
      clip: "graph",
      src: 1.6,
      rate: 1.3,
      t0: 2.8,
      t1: 6.6,
      kf: [
        [2.8, { o: 0, s: 1.14, blur: 14 }],
        [3.6, { o: 1, blur: 0, s: 1 }],
      ],
    },
    { type: "clip", clip: "graph", src: 8.1, t0: 6.3, t1: 8.9, kf: [...xfade(6.3, 0.35)] },
    {
      type: "clip",
      clip: "graph",
      src: 13.0,
      t0: 8.6,
      t1: 11.2,
      kf: [...xfade(8.6, 0.35), [8.6, { s: 1 }], [10.4, { s: 1.03 }], ...cardOut(10.6, 0.6)],
    },
    scrim(3.4, 10.6),
    caption(
      3.6,
      6.3,
      "The multiverse map",
      "Every film and series, <em>mapped</em>",
      "141 projects · 18 universes · 252 connections",
    ),
    caption(
      6.6,
      10.5,
      "Story connections",
      "Follow every <em>crossover</em>",
      "Select a project to trace what leads in and out",
    ),

    { type: "clip", clip: "timeline", src: 4.4, t0: 10.8, t1: 14.4, kf: [...cardIn(10.8, 0.7), ...cardOut(13.8, 0.6)] },
    scrim(11.2, 13.9),
    caption(11.3, 13.9, "The timeline", "Release order or the <em>chronological</em> story", ""),

    { type: "clip", clip: "projects", src: 5.4, t0: 14.0, t1: 15.9, kf: [...cardIn(14.0, 0.7, { ry: 9 })] },
    {
      type: "clip",
      clip: "characters",
      src: 3.4,
      t0: 15.6,
      t1: 17.6,
      kf: [...xfade(15.6, 0.35), ...cardOut(17.0, 0.6)],
    },
    scrim(14.4, 17.1),
    caption(
      14.5,
      17.1,
      "The database",
      "141 projects · <em>86 characters</em>",
      "Canon classification and sources for every entry",
    ),

    { type: "clip", clip: "watch", src: 5.7, t0: 17.2, t1: 19.1, kf: [...cardIn(17.2, 0.7, { ry: -9 })] },
    {
      type: "clip",
      clip: "watch",
      src: 9.4,
      t0: 18.8,
      t1: 20.9,
      kf: [...xfade(18.8, 0.35), [20.1, { o: 1, s: 1, blur: 0 }], [20.9, { o: 0, s: 1.12, blur: 10 }]],
    },
    scrim(17.6, 20.3),
    caption(17.7, 20.3, "Watch Guide", "A watch plan for <em>any goal</em>", "Track your progress as you go"),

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
        [23.0, { dim: 0.72, blur: 5, s: 0.97 }],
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
    { type: "whoosh", t: 9.7 },
    { type: "whoosh", t: 13.5 },
    { type: "whoosh", t: 16.9 },
    { type: "rise", t: 20.4, until: 21.4 },
    { type: "hit", t: 21.4 },
  ],
  sections: {
    intro: [0, 3],
    map: [3, 10],
    timeline: [10, 13.8],
    data: [13.8, 17.2],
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
      html: `<span>MARVEL</span><br><span class="acc">UNIVERSE</span><br><span>EXPLORER</span>`,
      opts: { inDur: 0.9, outDur: 0.4 },
    },
    {
      type: "text",
      anim: "track",
      t0: 0.9,
      t1: 3.1,
      cls: "tagline v",
      html: "ONE MULTIVERSE.<br>COUNTLESS STORIES.",
      opts: { inDur: 1.0, outDur: 0.4, from: 0.5, to: 0.24 },
    },

    {
      type: "clip",
      clip: "mGraph",
      src: 1.0,
      t0: 2.9,
      t1: 10.0,
      w: PHONE.w,
      top: PHONE.top,
      kf: [[0, card], ...phoneIn(2.9), ...phoneOut(9.6)],
    },
    vcap(3.2, 7.0, "The multiverse map", "Every Marvel film and series, <em>mapped</em>"),
    vcap(7.2, 9.7, "Story connections", "Tap a project to trace its <em>connections</em>"),

    {
      type: "clip",
      clip: "mTimeline",
      src: 0.6,
      t0: 9.8,
      t1: 13.8,
      w: PHONE.w,
      top: PHONE.top,
      kf: [[0, card], ...phoneIn(9.8), ...phoneOut(13.4)],
    },
    vcap(10.0, 13.5, "The timeline", "Release order or <em>chronological</em>"),

    {
      type: "clip",
      clip: "mCharacters",
      src: 0.5,
      t0: 13.6,
      t1: 17.2,
      w: PHONE.w,
      top: PHONE.top,
      kf: [[0, card], ...phoneIn(13.6), ...phoneOut(16.8)],
    },
    vcap(13.8, 16.9, "Characters", "86 characters, <em>every universe</em>"),

    {
      type: "clip",
      clip: "mWatch",
      src: 2.3,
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
