"use client";

import { ArrowUpRight, GitBranch, X } from "lucide-react";
import Link from "next/link";
import {
  type Family,
  type FamilyRelation,
  generationsAway,
  type LineagePerson,
  relationLabel,
  relativesOf,
} from "@/lib/legacy-lineage";
import { CharacterPicture } from "./character-picture";
import type { ProjectInfo, TraceMode, UniverseInfo } from "./family-tree";

type Props = {
  person: LineagePerson;
  family: Family;
  people: Map<string, LineagePerson>;
  /** Every relationship in the person's universe (relatives can sit in another family of the same continuity). */
  relations: FamilyRelation[];
  universe: UniverseInfo;
  universes: Record<string, UniverseInfo>;
  projects: Record<string, ProjectInfo>;
  /** Versions of this person in other continuities, with the family each belongs to. */
  versions: { person: LineagePerson; family: Family }[];
  trace: TraceMode;
  onTrace: (mode: TraceMode) => void;
  /** Whether this person's descendants are folded away in the tree (null: no descendants to fold). */
  branchCollapsed: boolean | null;
  onToggleBranch: () => void;
  onSelect: (id: string) => void;
  onSwitch: (familyId: string, personId: string) => void;
  onClose: () => void;
};

const projectLabel = (projects: Record<string, ProjectInfo>, id: string) => {
  const p = projects[id];
  return p ? `${p.title}${p.year ? ` (${p.year})` : ""}` : id;
};

export function PersonPanel({ person, family, people, relations, universe, universes, projects, versions, trace, onTrace, branchCollapsed, onToggleBranch, onSelect, onSwitch, onClose }: Props) {
  const rel = relativesOf(person.id, relations);
  const up = generationsAway(person.id, relations, "up");
  const down = generationsAway(person.id, relations, "down");
  const name = (id: string) => people.get(id)?.name ?? id;

  const Row = ({ id, label, r }: { id: string; label: string; r: FamilyRelation | null }) => (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5">
      <button type="button" className="link text-sm font-medium" onClick={() => onSelect(id)}>
        {name(id)}
      </button>
      <span className="text-dim text-xs">
        {label}
        {r && (
          <>
            {" · "}
            <Link className="hover:text-fg underline decoration-dotted underline-offset-2" href={`/projects/${r.project}`}>
              {projectLabel(projects, r.project)}
            </Link>
            {r.confidence !== "confirmed" && <span className="text-gold"> · {r.confidence}</span>}
          </>
        )}
      </span>
    </li>
  );

  const groups: [string, { id: string; label: string; r: FamilyRelation | null }[]][] = [
    ["Parents", rel.parents.map((x) => ({ id: x.id, label: relationLabel(x.rel) === "Parent" ? "Parent" : relationLabel(x.rel), r: x.rel }))],
    ["Raised by", rel.adoptiveParents.map((x) => ({ id: x.id, label: relationLabel(x.rel), r: x.rel }))],
    ["Spouses and partners", rel.partners.map((x) => ({ id: x.id, label: relationLabel(x.rel), r: x.rel }))],
    ["Siblings", rel.siblings.map((x) => ({ id: x.id, label: x.label, r: x.rel }))],
    ["Children", rel.children.map((x) => ({ id: x.id, label: "Child", r: x.rel }))],
    ["Raised", rel.adoptedChildren.map((x) => ({ id: x.id, label: relationLabel(x.rel), r: x.rel }))],
    ["Clones and genetic links", rel.genetic.map((x) => ({ id: x.id, label: relationLabel(x.rel), r: x.rel }))],
  ];

  return (
    <article className="flex flex-col gap-5" data-testid="lineage-panel" data-person={person.id}>
      <header className="flex items-start gap-4">
        <div className="size-20 shrink-0">
          <CharacterPicture person={person} color={universe.color} size={80} className="size-20 text-lg" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="display text-3xl leading-none">{person.name}</h3>
          {person.alias && <p className="text-muted mt-1 text-sm">{person.alias}</p>}
          <p className="mt-2 flex flex-wrap gap-1.5">
            <span className="chip" style={{ borderColor: `${universe.color}88`, color: universe.color }}>
              {universe.label}
            </span>
            {person.died && <span className="chip">Dies in {projectLabel(projects, person.died)}</span>}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close details" className="text-dim hover:text-fg hit-44 -mt-1 -mr-1 grid size-8 place-items-center rounded-md hover:bg-white/5">
          <X className="size-4" />
        </button>
      </header>

      {(person.bio || person.note || person.actor || person.image) && (
        <div className="text-muted flex flex-col gap-2 text-sm leading-relaxed">
          {person.bio && <p>{person.bio}</p>}
          {person.note && <p>{person.note}</p>}
          {person.actor && <p className="text-dim text-xs">Played by {person.actor}</p>}
          {person.image && (
            <p className="text-dim text-xs">
              Picture:{" "}
              <a className="hover:text-fg underline decoration-dotted underline-offset-2" href={person.image.page} target="_blank" rel="noreferrer">
                {person.image.credit}
              </a>{" "}
              (fair use)
            </p>
          )}
        </div>
      )}

      <section>
        <h4 className="eyebrow mb-1">Family</h4>
        {groups.every(([, items]) => !items.length) && <p className="text-dim text-sm">No family relationships recorded.</p>}
        {groups
          .filter(([, items]) => items.length)
          .map(([title, items]) => (
            <div key={title} className="border-line border-t pt-2 pb-1 first:border-t-0">
              <p className="text-dim text-[11px] font-semibold tracking-wide uppercase">{title}</p>
              <ul>
                {items.map((x) => (
                  <Row key={`${title}-${x.id}`} id={x.id} label={x.label} r={x.r} />
                ))}
              </ul>
            </div>
          ))}
      </section>

      <section className="card p-4" data-testid="trace-bloodline">
        <h4 className="eyebrow flex items-center gap-1.5">
          <GitBranch className="text-accent size-3.5" /> Trace the bloodline
        </h4>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Highlight in the tree">
          {(
            [
              ["off", "Off"],
              ["ancestors", "Ancestors"],
              ["descendants", "Descendants"],
              ["both", "Both"],
            ] as const
          ).map(([m, label]) => (
            <button key={m} type="button" className="chip" aria-pressed={trace === m} onClick={() => onTrace(m)}>
              {label}
            </button>
          ))}
        </div>
        {branchCollapsed !== null && (
          <button type="button" className="chip mt-2" onClick={onToggleBranch} aria-expanded={!branchCollapsed}>
            {branchCollapsed ? "Expand this branch" : "Collapse this branch"}
          </button>
        )}
        {[
          ["Ancestry", up, ["Parents", "Grandparents", "Great-grandparents"]],
          ["Descendants", down, ["Children", "Grandchildren", "Great-grandchildren"]],
        ].map(([title, levels, names]) => (
          <div key={title as string} className="mt-3">
            <p className="text-dim text-[11px] font-semibold tracking-wide uppercase">{title as string}</p>
            {(levels as string[][]).length ? (
              <ol className="mt-1 flex flex-col gap-1">
                {(levels as string[][]).map((ids, i) => (
                  <li key={i} className="text-sm">
                    <span className="text-dim text-xs">{(names as string[])[i] ?? `${i + 1} generations away`}: </span>
                    {ids.map((id, j) => (
                      <span key={id}>
                        {j > 0 && ", "}
                        <button type="button" className="link" onClick={() => onSelect(id)}>
                          {name(id)}
                        </button>
                      </span>
                    ))}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-dim mt-1 text-sm">None shown on screen.</p>
            )}
          </div>
        ))}
      </section>

      {versions.length > 0 && (
        <section>
          <h4 className="eyebrow mb-2">In other continuities</h4>
          <p className="text-dim mb-2 text-xs">Separate people with separate families. Their relationships are never combined.</p>
          <div className="flex flex-wrap gap-1.5">
            {versions.map((v) => (
              <button key={v.person.id} type="button" className="chip" onClick={() => onSwitch(v.family.id, v.person.id)}>
                <span className="size-2 rounded-full" style={{ background: universes[v.person.universe]?.color }} />
                {universes[v.person.universe]?.name ?? v.person.universe}
              </button>
            ))}
          </div>
        </section>
      )}

      {person.appearances.length > 0 && (
        <section>
          <h4 className="eyebrow mb-2">Appearances</h4>
          <ul className="flex flex-wrap gap-1.5">
            {person.appearances.slice(0, 12).map((id) => (
              <li key={id}>
                <Link className="chip hover:text-fg" href={`/projects/${id}`}>
                  {projectLabel(projects, id)}
                </Link>
              </li>
            ))}
            {person.appearances.length > 12 && <li className="text-dim self-center text-xs">+{person.appearances.length - 12} more</li>}
          </ul>
        </section>
      )}

      {person.character && (
        <Link href={`/characters/${person.character}`} className="link inline-flex items-center gap-1 text-sm font-medium">
          Open character page <ArrowUpRight className="size-3.5" />
        </Link>
      )}
      <p className="text-dim text-xs">
        Part of {family.name}. Each relationship links to the {universe.name} project that shows it.
      </p>
    </article>
  );
}
