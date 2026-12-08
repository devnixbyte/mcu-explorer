import type { GraphPreview } from "@/lib/graph-preview";

/**
 * The multiverse overview drawn straight from the server's layout, shown while the interactive
 * graph loads: same positions and framing, so the hand-over to the live graph is seamless.
 * Purely visual; it disappears once the graph is ready.
 */
export function OverviewPreview({
  preview,
  colors,
  insets,
  hidden,
  className,
}: {
  preview: GraphPreview;
  colors: Record<string, string>;
  insets: { left: number; right: number; top: number; bottom: number };
  hidden: boolean;
  className?: string;
}) {
  const [x0, y0, x1, y1] = preview.box;
  return (
    <div
      aria-hidden
      data-testid="graph-preview"
      className={`pointer-events-none absolute transition-opacity duration-500 ${className ?? ""}`}
      style={{ left: insets.left + 30, right: insets.right + 30, top: insets.top + 30, bottom: insets.bottom + 30, opacity: hidden ? 0 : 1 }}
    >
      <svg className="size-full" viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} preserveAspectRatio="xMidYMid meet">
        {preview.frames.map((f) => (
          <g key={f.u}>
            <rect x={f.x - f.w / 2} y={f.y - f.h / 2} width={f.w} height={f.h} rx={48} fill="none" stroke={colors[f.u] ?? "#888"} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="12 8" />
          </g>
        ))}
        {preview.galaxies.map((g) => (
          <circle key={g.u} cx={g.x} cy={g.y} r={g.r} fill={colors[g.u] ?? "#888"} fillOpacity={0.07} stroke={colors[g.u] ?? "#888"} strokeOpacity={0.45} strokeWidth={2} />
        ))}
        {preview.dots.map(([x, y, r, u], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#171923" stroke={colors[preview.universes[u]] ?? "#888"} strokeWidth={3} />
        ))}
        {preview.galaxies.map((g) => (
          <text key={`t${g.u}`} x={g.x} y={g.y - g.r - 22} textAnchor="middle" fontSize={56} fontWeight={600} fill={colors[g.u] ?? "#ddd"} style={{ paintOrder: "stroke", stroke: "#090a0f", strokeWidth: 12 }}>
            {g.label} <tspan fill="#6e6e7c">{g.count}</tspan>
          </text>
        ))}
      </svg>
    </div>
  );
}
