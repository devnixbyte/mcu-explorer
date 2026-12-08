import Link from "next/link";
import { DESIGNATION_TYPE_COLOR, DESIGNATION_TYPE_DEFINITION, DESIGNATION_TYPE_LABEL, NO_DESIGNATION, VERIFICATION_LABEL } from "@/lib/designations";
import type { Designation, DesignationType, UniverseDef } from "@/lib/schema";
import { cn } from "@/lib/utils";

/** Pill naming how an Earth number is established (on screen, official publication, comics, unverified). */
export function DesignationBadge({ type, className }: { type: DesignationType; className?: string }) {
  const c = DESIGNATION_TYPE_COLOR[type];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wide uppercase", className)}
      style={{ borderColor: `${c}66`, color: c, background: `${c}14` }}
      title={DESIGNATION_TYPE_DEFINITION[type]}
    >
      <span className="size-1.5 rounded-full" style={{ background: c }} />
      {DESIGNATION_TYPE_LABEL[type]}
    </span>
  );
}

/**
 * A universe's identity line: its Earth number (large) and name, or the explicit statement that no
 * number is officially confirmed. Links to the universe's page.
 */
export function UniverseIdentity({ universe, className, link = true, size = "sm" }: { universe: UniverseDef; className?: string; link?: boolean; size?: "sm" | "lg" }) {
  const d = universe.earth.primary;
  const body = (
    <span className={cn("inline-flex flex-col", className)}>
      {d ? (
        <span className={cn("display tracking-wide", size === "lg" ? "text-4xl sm:text-5xl" : "text-base")} style={{ color: universe.color }}>
          {d.number}
        </span>
      ) : (
        <span className={cn("text-dim", size === "lg" ? "text-sm" : "text-[11px]")}>{NO_DESIGNATION}</span>
      )}
      <span className={cn(size === "lg" ? "text-fg mt-1 text-lg" : "text-muted text-xs")}>{universe.name}</span>
    </span>
  );
  return link ? (
    <Link href={`/universes/${universe.id}`} className="hover:opacity-90">
      {body}
    </Link>
  ) : (
    body
  );
}

/** Compact inline form: "Earth-616" in the universe colour plus the type badge, or the not-confirmed note. */
export function EarthInline({ universe, badge = true }: { universe: UniverseDef; badge?: boolean }) {
  const d = universe.earth.primary;
  if (!d) return <span className="text-dim text-xs">{NO_DESIGNATION}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Link href={`/universes/${universe.id}`} className="hit-44 font-mono text-xs font-semibold tracking-wide hover:underline" style={{ color: universe.color }}>
        {d.number}
      </Link>
      {badge && <DesignationBadge type={d.type} />}
      {badge && d.verification === "reported" && (
        <span className="text-dim text-[10px] tracking-wide uppercase" title={VERIFICATION_LABEL.reported}>
          reported · publication not identified
        </span>
      )}
    </span>
  );
}

/** One designation with where it appears and its verification, for detail views. */
export function DesignationDetail({ d, primary, sourceLink }: { d: Designation; primary?: boolean; sourceLink: React.ReactNode }) {
  return (
    <div className="border-line rounded-[10px] border bg-black/30 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold">{d.number}</span>
        <DesignationBadge type={d.type} />
        {primary && <span className="chip !py-0 text-[10px]">Primary</span>}
      </div>
      <p className="text-muted mt-2 text-xs leading-relaxed">{d.appearsIn}</p>
      {d.note && <p className="text-dim mt-1 text-xs leading-relaxed">{d.note}</p>}
      <p className="text-dim mt-2 text-[11px]">
        {VERIFICATION_LABEL[d.verification]}
        {d.date ? ` · ${d.date}` : ""}
      </p>
      <div className="mt-1">{sourceLink}</div>
    </div>
  );
}
