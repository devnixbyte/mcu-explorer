import Link from "next/link";
import { ConnectionMapMotion } from "@/components/connection-map-motion";
import { CONFIDENCE_LABEL, CONNECTION_COLOR, relations } from "@/lib/derive";
import { isOfficial, type Dataset, type Project } from "@/lib/schema";

const clip = (s: string, n = 30) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** "What connects to this project?" — incoming links on the left, outgoing on the right. */
export function ConnectionMap({ data, project }: { data: Dataset; project: Project }) {
  const r = relations(data, project.id);
  const incoming = [...r.before, ...r.related.filter((l) => l.connection.to === project.id)];
  const outgoing = [...r.after, ...r.related.filter((l) => l.connection.from === project.id)];
  if (!incoming.length && !outgoing.length)
    return <p className="text-muted text-sm">No connections to other projects have been recorded.</p>;

  const row = 34;
  const rows = Math.max(incoming.length, outgoing.length, 3);
  const H = rows * row + 40;
  const cy = H / 2;
  const y = (i: number, n: number) => cy + (i - (n - 1) / 2) * row;
  const uni = new Map(data.universes.map((u) => [u.id, u.color]));

  const side = (items: typeof incoming, left: boolean) =>
    items.map((l, i) => {
      const ny = y(i, items.length);
      const nx = left ? 250 : 650;
      const color = CONNECTION_COLOR[l.connection.type];
      const soft = !isOfficial(l.connection);
      // Paths run in the direction of the story: into the project from the left, out of it to the right.
      const d = left
        ? `M ${nx} ${ny} C 350 ${ny}, 370 ${cy}, 450 ${cy}`
        : `M 450 ${cy} C 530 ${cy}, 550 ${ny}, ${nx} ${ny}`;
      const id = `cm-${project.id}-${left ? "in" : "out"}-${i}`;
      const delay = Math.min((left ? 0 : 0.1) + i * 0.05, 0.6);
      return (
        <g
          key={`${l.project.id}-${l.connection.type}-${left}`}
          className="cm-link"
          style={{ ["--cm-delay" as string]: `${delay}s` }}
        >
          <path id={id} d={d} fill="none" stroke={color} strokeWidth={6} strokeOpacity={0.08} className="cm-halo" />
          <path
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={1.6}
            strokeOpacity={0.7}
            pathLength={soft ? undefined : 1}
            strokeDasharray={soft ? "4 5" : undefined}
            strokeLinecap="round"
            className={soft ? "cm-path cm-path-soft" : "cm-path cm-path-solid"}
          />
          {/* A soft wave of light along the link. Every wave keeps the same pace: in through the
              links on the left, then on out through the links on the right. */}
          <path
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={soft ? 2.6 : 3.6}
            strokeLinecap="round"
            pathLength={1}
            className={left ? "cm-wave cm-wave-in" : "cm-wave cm-wave-out"}
            opacity={soft ? 0.5 : 0.95}
          />
          {!soft && (
            <path
              d={d}
              fill="none"
              stroke="#fff"
              strokeWidth={1.2}
              strokeLinecap="round"
              pathLength={1}
              className={left ? "cm-wave cm-wave-in" : "cm-wave cm-wave-out"}
              opacity={0.75}
            />
          )}
          <Link
            href={`/projects/${l.project.id}`}
            aria-label={`${l.project.title}: ${l.connection.note}`}
            className="cm-node"
          >
            <title>{`${l.project.title} — ${l.connection.note}${soft ? ` (${CONFIDENCE_LABEL[l.connection.confidence].toLowerCase()})` : ""}`}</title>
            <rect x={left ? 0 : nx - 12} y={ny - row / 2} width={262} height={row} fill="transparent" />
            <circle cx={nx} cy={ny} r={11} fill={uni.get(l.project.universe)} opacity={0.18} className="cm-node-glow" />
            <circle cx={nx} cy={ny} r={7} fill="#10121a" stroke={uni.get(l.project.universe)} strokeWidth={2.5} />
            <text
              x={left ? nx - 14 : nx + 14}
              y={ny + 4}
              textAnchor={left ? "end" : "start"}
              className="fill-fg text-[12.5px] transition-colors"
            >
              {clip(l.project.title)}
            </text>
          </Link>
        </g>
      );
    });

  return (
    <ConnectionMapMotion>
      <svg
        viewBox={`0 0 900 ${H}`}
        className="cm-svg w-full min-w-[640px]"
        role="group"
        aria-label={`Projects connected to ${project.title}`}
      >
        <defs>
          <radialGradient id="cm-core">
            <stop offset="0" stopColor="#e54855" stopOpacity={0.3} />
            <stop offset="1" stopColor="#e54855" stopOpacity={0} />
          </radialGradient>
        </defs>
        <text x={250} y={14} textAnchor="end" className="fill-dim font-mono text-[10px] tracking-widest uppercase">
          Leads into this
        </text>
        <text x={650} y={14} className="fill-dim font-mono text-[10px] tracking-widest uppercase">
          Leads out of this
        </text>
        {side(incoming, true)}
        {side(outgoing, false)}
        <circle cx={450} cy={cy} r={44} fill="url(#cm-core)" />
        <circle cx={450} cy={cy} r={16} fill="#10121a" stroke="#fff" strokeWidth={3} />
        <text x={450} y={cy + 44} textAnchor="middle" className="fill-fg text-[12px] font-semibold">
          {clip(project.title, 26)}
        </text>
      </svg>
    </ConnectionMapMotion>
  );
}
