import { BadgeCheck, CircleHelp, CircleSlash, ExternalLink, Link2, MessageCircleQuestion } from "lucide-react";
import Link from "next/link";
import {
  CONFIDENCE_COLOR,
  CONFIDENCE_LABEL,
  CONNECTION_COLOR,
  CONNECTION_LABEL,
  CONTINUITY_COLOR,
  CONTINUITY_LABEL,
  continuityShort,
  STATUS_COLOR,
  STATUS_LABEL,
  TYPE_LABEL,
  year,
} from "@/lib/derive";
import type { Canon, Confidence, Connection, Continuity, Project, ProjectStatus, Source } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { Poster } from "./poster";

const pill =
  "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase";
const tint = (c: string) => ({ color: c, borderColor: `${c}66`, background: `${c}14` });

/** Continuity classification, e.g. "MCU Sacred Timeline". `short` uses compact names for cards. */
export function ContinuityBadge({
  continuity,
  short,
  className,
}: {
  continuity: Continuity;
  short?: boolean;
  className?: string;
}) {
  const c = CONTINUITY_COLOR[continuity];
  return (
    <span className={cn(pill, className)} style={tint(c)} title={CONTINUITY_LABEL[continuity]}>
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: c }} />
      {/* Long names (e.g. "Marvel Television Legacy") shorten rather than push narrow cards wider. */}
      <span className="truncate">{short ? continuityShort(continuity) : CONTINUITY_LABEL[continuity]}</span>
    </span>
  );
}

const CONFIDENCE_ICON: Record<Confidence, typeof BadgeCheck> = {
  "officially-confirmed": BadgeCheck,
  "officially-connected": Link2,
  "strongly-supported": CircleHelp,
  unconfirmed: CircleSlash,
  "fan-theory": MessageCircleQuestion,
};
export function ConfidenceTag({ confidence, className }: { confidence: Confidence; className?: string }) {
  const Icon = CONFIDENCE_ICON[confidence];
  return (
    <span
      className={cn("inline-flex items-center gap-1 text-[11px] whitespace-nowrap", className)}
      style={{ color: CONFIDENCE_COLOR[confidence] }}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      {CONFIDENCE_LABEL[confidence]}
    </span>
  );
}

/** Continuity plus how firmly it is established. */
export function CanonBadge({ canon, short, className }: { canon: Canon; short?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <ContinuityBadge continuity={canon.continuity} short={short} />
      {!short && <ConfidenceTag confidence={canon.confidence} />}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  const c = STATUS_COLOR[status];
  return (
    <span className={cn(pill, className)} style={tint(c)}>
      <span
        className={cn("size-1.5 rounded-full", status === "ongoing" && "animate-pulse-soft")}
        style={{ background: c }}
      />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function ConnectionTag({ connection }: { connection: Connection }) {
  return (
    <span className="text-muted inline-flex items-center gap-1.5 text-[11px]">
      <span className="h-0.5 w-3 rounded" style={{ background: CONNECTION_COLOR[connection.type] }} />
      {CONNECTION_LABEL[connection.type]}
    </span>
  );
}

export function SourceLink({ source }: { source: Source | undefined }) {
  if (!source) return null;
  const internal = source.url.startsWith("/");
  const cls = "link inline-flex items-center gap-1 text-xs";
  return internal ? (
    <Link href={source.url} className={cls}>
      {source.label}
    </Link>
  ) : (
    <a href={source.url} target="_blank" rel="noreferrer" className={cls}>
      {source.label}
      <ExternalLink className="size-3 shrink-0" aria-hidden />
    </a>
  );
}

export function ProjectCard({
  project,
  canon,
  color,
  note,
}: {
  project: Project;
  canon: Canon;
  color: string;
  note?: React.ReactNode;
}) {
  return (
    <Link
      href={`/projects/${project.id}`}
      className="group flex flex-col gap-2 rounded-[12px] transition-transform duration-300 hover:-translate-y-1"
    >
      <Poster project={project} color={color} sizes="(max-width: 640px) 45vw, 200px" className="text-[13px]" />
      <div>
        <p className="group-hover:text-accent-strong line-clamp-2 text-sm leading-snug font-medium">{project.title}</p>
        <p className="text-dim mt-0.5 text-xs">
          {TYPE_LABEL[project.type]} · {year(project) ?? "TBA"}
        </p>
        <span className="mt-1.5 flex flex-wrap gap-1">
          <ContinuityBadge continuity={canon.continuity} short />
          {project.status !== "released" && project.status !== "completed" && <StatusBadge status={project.status} />}
        </span>
        {note}
      </div>
    </Link>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="animate-rise mb-8 max-w-3xl">
      <p className="eyebrow text-accent mb-2">{eyebrow}</p>
      <h1 className="display text-5xl sm:text-6xl">{title}</h1>
      {children && <div className="text-muted mt-3 text-sm leading-relaxed sm:text-base">{children}</div>}
    </header>
  );
}

export const Page = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("mx-auto w-full max-w-[1300px] px-4 py-10 sm:py-14", className)}>{children}</div>
);
