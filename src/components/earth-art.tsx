import type { ReactNode } from "react";

/**
 * Original banner art for each Earth of the Spider-Verse films, drawn in the style that world has
 * in the films (watercolour Earth-65, Lego Earth-13122, the neon 2099 of Earth-928…). No film
 * images are used: the art is generated here, so every Earth gets one and none needs a licence.
 */

const W = 400;
const H = 120;

/** Deterministic pseudo-random numbers, so the server and every visit draw the same art. */
function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** A simple spider mark (a generic spider, not any character's emblem). */
function Spider({ x, y, s = 1, fill }: { x: number; y: number; s?: number; fill: string }) {
  const legs = [-1, 1].flatMap((d) => [-34, -12, 12, 34].map((a) => ({ d, a })));
  return (
    <g
      transform={`translate(${x} ${y}) scale(${s})`}
      fill="none"
      stroke={fill}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {legs.map(({ d, a }, i) => (
        <path
          key={i}
          d={`M0 ${a / 6} q${d * 14} ${-6 + a / 4} ${d * 22} ${a / 2.2} l${d * 4} ${10 + Math.abs(a) / 6}`}
        />
      ))}
      <ellipse cx={0} cy={-7} rx={5} ry={6} fill={fill} stroke="none" />
      <ellipse cx={0} cy={7} rx={7} ry={10} fill={fill} stroke="none" />
    </g>
  );
}

type Draw = (id: string, r: () => number, mark: boolean) => ReactNode;

const halftone = (id: string, color: string, size = 8) => (
  <pattern id={`${id}-ht`} width={size} height={size} patternUnits="userSpaceOnUse">
    <circle cx={size / 2} cy={size / 2} r={size / 3.2} fill={color} />
  </pattern>
);

const ART: Record<string, Draw> = {
  // Miles's Brooklyn: comic halftone with the films' red/blue misregistration.
  "Earth-1610": (id, _r, mark) => (
    <>
      <defs>{halftone(id, "#ff2a4a")}</defs>
      <rect width={W} height={H} fill="#0d1033" />
      <rect width={W} height={H} fill={`url(#${id}-ht)`} opacity={0.35} />
      {[60, 150, 230, 300, 360].map((x, i) => (
        <rect key={i} x={x} y={40 - (i % 2) * 18} width={34} height={H} fill="#141a4a" />
      ))}
      {mark && <Spider x={202} y={58} s={1.2} fill="#00e5ff" />}
      {mark && <Spider x={198} y={60} s={1.2} fill="#ff2a4a" />}
    </>
  ),
  // Peter B.'s older, warmer world.
  "Earth-616B": (id, _r, mark) => (
    <>
      <defs>
        {halftone(id, "#e8a33a", 10)}
        <linearGradient id={`${id}-g`} x1="0" x2="1">
          <stop offset="0" stopColor="#7a2e1d" />
          <stop offset="1" stopColor="#2b1a35" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-g)`} />
      <rect width={W} height={H} fill={`url(#${id}-ht)`} opacity={0.25} />
      <circle cx={320} cy={30} r={22} fill="#f4c16b" opacity={0.85} />
      {mark && <Spider x={120} y={62} s={1.1} fill="#f6d9a8" />}
    </>
  ),
  // The 1967 cartoon: flat sixties colours and a simple skyline.
  "Earth-67": (id, _r, mark) => (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a7bd5" />
          <stop offset="1" stopColor="#a6d1ff" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      {[
        [10, 60],
        [50, 40],
        [95, 70],
        [130, 35],
        [180, 55],
        [230, 30],
        [270, 65],
        [310, 45],
        [355, 60],
      ].map(([x, y], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={42}
          height={H}
          fill={i % 2 ? "#e6462e" : "#f2c14e"}
          stroke="#1b1b1b"
          strokeWidth={2}
        />
      ))}
      {mark && <Spider x={200} y={34} s={0.8} fill="#1b1b1b" />}
    </>
  ),
  // Gwen's world: soft impressionistic watercolour.
  "Earth-65": (id, r, mark) => (
    <>
      <defs>
        <filter id={`${id}-wc`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves={3} seed={7} />
          <feDisplacementMap in="SourceGraphic" scale={28} />
          <feGaussianBlur stdDeviation={6} />
        </filter>
      </defs>
      <rect width={W} height={H} fill="#f3e8f2" />
      <g filter={`url(#${id}-wc)`} opacity={0.85}>
        {Array.from({ length: 9 }, (_, i) => (
          <circle
            key={i}
            cx={r() * W}
            cy={r() * H}
            r={26 + r() * 40}
            fill={["#f49ac1", "#7fd1d8", "#b9a3f0", "#ffd3e2"][i % 4]}
          />
        ))}
      </g>
      {mark && <Spider x={300} y={60} s={1.1} fill="#ffffff" />}
    </>
  ),
  // Mumbattan: saffron, magenta and teal, radiating like a festival print.
  "Earth-50101": (id, _r, mark) => (
    <>
      <defs>
        <radialGradient id={`${id}-g`} cx="0.5" cy="0.5" r="0.7">
          <stop offset="0" stopColor="#ffb703" />
          <stop offset="1" stopColor="#d6246e" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-g)`} />
      <g transform={`translate(${W / 2} ${H / 2})`}>
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d="M0 0 L240 -14 L240 14 Z"
            fill={i % 2 ? "#ffd166" : "#ef476f"}
            opacity={0.45}
            transform={`rotate(${i * 15})`}
          />
        ))}
        {[54, 40, 28].map((rad, i) => (
          <circle
            key={i}
            r={rad}
            fill="none"
            stroke={["#118ab2", "#ffffff", "#06d6a0"][i]}
            strokeWidth={4}
            strokeDasharray={i === 1 ? "4 6" : undefined}
          />
        ))}
      </g>
      {mark && <Spider x={W / 2} y={H / 2} s={0.7} fill="#ffffff" />}
    </>
  ),
  // Spider-Punk: torn newsprint collage, hot pink and electric blue.
  "Earth-138": (id, r, mark) => (
    <>
      <defs>{halftone(id, "#111111", 6)}</defs>
      <rect width={W} height={H} fill="#e9e4d8" />
      <rect width={W} height={H} fill={`url(#${id}-ht)`} opacity={0.25} />
      {Array.from({ length: 7 }, (_, i) => {
        const x = r() * W;
        const y = r() * H;
        return (
          <polygon
            key={i}
            points={`${x},${y} ${x + 70 + r() * 60},${y + r() * 20 - 10} ${x + 60 + r() * 40},${y + 40 + r() * 20} ${x - 10},${y + 30 + r() * 20}`}
            fill={["#ff2e88", "#1f4bff", "#111111", "#ffe600"][i % 4]}
            opacity={0.9}
          />
        );
      })}
      {mark && (
        <text
          x={24}
          y={84}
          fontSize={54}
          fontWeight={900}
          fill="#111"
          fontFamily="Impact, sans-serif"
          transform="rotate(-6 24 84)"
        >
          PUNK
        </text>
      )}
      {mark && <Spider x={330} y={60} s={1.1} fill="#111111" />}
    </>
  ),
  // Nueva York, 2099: neon perspective grid on a night sky.
  "Earth-928": (id, _r, mark) => (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a0420" />
          <stop offset="1" stopColor="#2a0d4a" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      {[30, 70, 110, 290, 330, 370].map((x, i) => (
        <rect
          key={i}
          x={x - 12}
          y={10 + (i % 3) * 12}
          width={24}
          height={60}
          fill="none"
          stroke="#00e1ff"
          strokeWidth={1.2}
          opacity={0.7}
        />
      ))}
      <g stroke="#ff7a00" strokeWidth={1.2} opacity={0.9}>
        {Array.from({ length: 13 }, (_, i) => (
          <line key={`v${i}`} x1={W / 2} y1={70} x2={-200 + i * 66} y2={H} />
        ))}
        {[74, 80, 89, 101, 118].map((y) => (
          <line key={`h${y}`} x1={0} y1={y} x2={W} y2={y} />
        ))}
      </g>
      {mark && <Spider x={W / 2} y={40} s={0.9} fill="#ff2a2a" />}
    </>
  ),
  // Jessica Drew: bold speed lines, red and purple.
  "Earth-332": (_id, _r, mark) => (
    <>
      <rect width={W} height={H} fill="#2a0f3a" />
      {Array.from({ length: 14 }, (_, i) => (
        <rect
          key={i}
          x={-40 + i * 34}
          y={-20}
          width={14}
          height={H + 60}
          fill={i % 2 ? "#e0245e" : "#7b2ff7"}
          opacity={0.55}
          transform={`skewX(-28)`}
        />
      ))}
      {mark && <Spider x={290} y={60} s={1.2} fill="#ffffff" />}
    </>
  ),
  // Spider-Byte: a hologram, all scanlines and pixels.
  "Earth-22191": (id, r, mark) => (
    <>
      <defs>
        <pattern id={`${id}-scan`} width={4} height={4} patternUnits="userSpaceOnUse">
          <rect width={4} height={1.4} fill="#00f0ff" opacity={0.35} />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="#0b0f2a" />
      {Array.from({ length: 60 }, (_, i) => {
        const s = 6 + Math.floor(r() * 3) * 4;
        return (
          <rect
            key={i}
            x={Math.floor(r() * (W / 8)) * 8}
            y={Math.floor(r() * (H / 8)) * 8}
            width={s}
            height={s}
            fill={i % 3 ? "#ff3df2" : "#00f0ff"}
            opacity={0.25 + r() * 0.5}
          />
        );
      })}
      <rect width={W} height={H} fill={`url(#${id}-scan)`} />
      {mark && <Spider x={200} y={60} s={1.2} fill="#c9fbff" />}
    </>
  ),
  // The Lego world: a baseplate of studs.
  "Earth-13122": (id, _r, mark) => (
    <>
      <defs>
        <pattern id={`${id}-studs`} width={20} height={20} patternUnits="userSpaceOnUse">
          <circle cx={10} cy={10} r={6} fill="#ffffff" opacity={0.25} />
          <circle cx={10} cy={10} r={6} fill="none" stroke="#000" strokeOpacity={0.25} strokeWidth={1.2} />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="#d01012" />
      <rect x={W * 0.55} width={W * 0.25} height={H} fill="#0055bf" />
      <rect x={W * 0.8} width={W * 0.2} height={H} fill="#f2cd37" />
      <rect width={W} height={H} fill={`url(#${id}-studs)`} />
      {mark && <Spider x={110} y={60} s={1.1} fill="#1b1b1b" />}
    </>
  ),
  // Sony's Spider-Man Universe: muted, grainy live-action tones.
  "Earth-688": (id, _r, mark) => (
    <>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#24343b" />
          <stop offset="1" stopColor="#5b4a3a" />
        </linearGradient>
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.18 0" />
        </filter>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-g)`} />
      <rect width={W} height={H} filter={`url(#${id}-grain)`} />
      <rect y={0} width={W} height={12} fill="#000" />
      <rect y={H - 12} width={W} height={12} fill="#000" />
      {mark && <Spider x={200} y={60} s={1} fill="#d9cdb8" />}
    </>
  ),
  // The MCU, only mentioned: red and gold.
  "Earth-199999": (id, _r, mark) => (
    <>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" x2="1">
          <stop offset="0" stopColor="#7a0c12" />
          <stop offset="1" stopColor="#c8102e" />
        </linearGradient>
        <pattern id={`${id}-hex`} width={24} height={21} patternUnits="userSpaceOnUse">
          <path d="M6 0h12l6 10.5L18 21H6L0 10.5z" fill="none" stroke="#f5c542" strokeOpacity={0.3} strokeWidth={1} />
        </pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-g)`} />
      <rect width={W} height={H} fill={`url(#${id}-hex)`} />
      {mark && <Spider x={200} y={60} s={1} fill="#f5c542" />}
    </>
  ),
  // Earth-42: the Prowler's dark, rain-soaked Brooklyn in purple and green.
  "Earth-42": (id, r, mark) => (
    <>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#120a1f" />
          <stop offset="1" stopColor="#2b1240" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-g)`} />
      {[20, 80, 140, 250, 310, 360].map((x, i) => (
        <rect key={i} x={x} y={30 + (i % 3) * 14} width={38} height={H} fill="#1a0f2b" stroke="#3b1f57" />
      ))}
      <g stroke="#7cff4f" strokeOpacity={0.35} strokeWidth={1}>
        {Array.from({ length: 50 }, (_, i) => {
          const x = r() * W;
          const y = r() * H;
          return <line key={i} x1={x} y1={y} x2={x - 4} y2={y + 14} />;
        })}
      </g>
      {mark && <Spider x={200} y={62} s={1.2} fill="#9b4dff" />}
    </>
  ),
};

/** Banner art for an Earth; a plain spider mark for any Earth without its own design. */
export function EarthArt({ number, className, mark = true }: { number: string; className?: string; mark?: boolean }) {
  const id = `earth-${number.toLowerCase()}`;
  const draw = ART[number];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-label={`Art for ${number}`}
      data-earth-art={number}
    >
      {draw ? (
        draw(id, rng(number), mark)
      ) : (
        <>
          <rect width={W} height={H} fill="#151a2b" />
          {mark && <Spider x={200} y={60} s={1.1} fill="#40daa6" />}
        </>
      )}
    </svg>
  );
}

export const EARTHS_WITH_ART = Object.keys(ART);
