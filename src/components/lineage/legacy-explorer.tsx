"use client";

import { ArrowRight, Search, Waypoints } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  COLLECTIONS,
  connectionPath,
  descendantsOf,
  EDGE_STYLE_LABEL,
  EDGE_STYLES,
  type EdgeStyle,
  edgeStyleOf,
  type Family,
  type FamilyRelation,
  familyRelations,
  type LineagePerson,
  relationPhrase,
} from "@/lib/legacy-lineage";
import { cn } from "@/lib/utils";
import { CharacterPicture } from "./character-picture";
import { EdgeSample, FamilyTree, type ProjectInfo, type TraceMode, type UniverseInfo } from "./family-tree";
import { PersonPanel } from "./person-panel";

export type LineageView = {
  people: LineagePerson[];
  families: Family[];
  relations: FamilyRelation[];
  universes: Record<string, UniverseInfo>;
  projects: Record<string, ProjectInfo>;
};

const sortName = (s: string) => s.replace(/^The\s+/i, "");
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function LegacyExplorer({ view, initialFamily, initialPerson }: { view: LineageView; initialFamily: string | null; initialPerson: string | null }) {
  const { families, relations, universes, projects } = view;
  const people = useMemo(() => new Map(view.people.map((p) => [p.id, p])), [view.people]);
  const familyOf = useMemo(() => {
    const m = new Map<string, Family>();
    for (const f of families) for (const id of f.members) if (!m.has(id)) m.set(id, f);
    return m;
  }, [families]);

  const startFamily = families.find((f) => f.id === initialFamily) ?? (initialPerson ? familyOf.get(initialPerson) : undefined) ?? families.find((f) => f.id === "maximoff") ?? families[0];
  const [familyId, setFamilyId] = useState(startFamily.id);
  const [selected, setSelected] = useState<string | null>(initialPerson && startFamily.members.includes(initialPerson) ? initialPerson : null);
  const [collapsedBy, setCollapsedBy] = useState<Record<string, string[]>>({});
  const [trace, setTrace] = useState<TraceMode>("off");
  const [hiddenStyles, setHiddenStyles] = useState<Set<EdgeStyle>>(new Set());
  const [pathIds, setPathIds] = useState<string[] | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; n: number } | null>(initialPerson ? { id: initialPerson, n: 0 } : null);
  const treeSection = useRef<HTMLElement>(null);

  const family = families.find((f) => f.id === familyId)!;
  const universe = universes[family.universe];
  const famRels = useMemo(() => familyRelations(family.members, relations), [family, relations]);
  const universeRels = useMemo(() => relations.filter((r) => people.get(r.from)?.universe === family.universe), [relations, people, family.universe]);
  const collapsed = collapsedBy[familyId] ?? [];

  const syncUrl = (f: string, p: string | null) => {
    const q = new URLSearchParams({ family: f });
    if (p) q.set("person", p);
    window.history.replaceState(null, "", `?${q}`);
  };

  const select = (id: string | null) => {
    setSelected(id);
    setPathIds(null);
    if (id === null) setTrace("off");
    syncUrl(familyId, id);
  };

  /** Open a family (and optionally a person in it), then bring the tree into view. */
  const open = (f: string, person: string | null = null, opts: { scroll?: boolean; trace?: TraceMode; path?: string[] | null } = {}) => {
    setFamilyId(f);
    setSelected(person);
    setTrace(opts.trace ?? "off");
    setPathIds(opts.path ?? null);
    if (person) {
      // Make sure the person is not hidden inside a collapsed branch.
      setCollapsedBy((c) => ({ ...c, [f]: [] }));
      setFocusRequest((r) => ({ id: person, n: (r?.n ?? 0) + 1 }));
    }
    syncUrl(f, person);
    if (opts.scroll !== false) treeSection.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const toggleCollapse = (id: string) =>
    setCollapsedBy((c) => {
      const cur = c[familyId] ?? [];
      return { ...c, [familyId]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
    });

  // ---- search
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const q = norm(query.trim());
    if (q.length < 2) return null;
    const ps = view.people
      .filter((p) => [p.name, p.alias ?? "", p.actor ?? ""].some((s) => norm(s).includes(q)))
      .sort((a, b) => Number(!norm(a.name).startsWith(q)) - Number(!norm(b.name).startsWith(q)))
      .slice(0, 8);
    const fs = families.filter((f) => norm(`${f.name} ${f.tagline}`).includes(q)).slice(0, 5);
    const us = Object.entries(universes).filter(([id, u]) => families.some((f) => f.universe === id) && norm(`${u.label} ${u.name}`).includes(q));
    return { ps, fs, us };
  }, [query, view.people, families, universes]);

  // ---- browse
  const [browse, setBrowse] = useState<"universe" | "relationship" | "az">("universe");
  const universeIds = [...new Set(families.map((f) => f.universe))];
  const [browseUniverse, setBrowseUniverse] = useState(universeIds[0]);
  const [browseStyle, setBrowseStyle] = useState<EdgeStyle>("adoptive");
  const styleCount = (f: Family, s: EdgeStyle) => familyRelations(f.members, relations).filter((r) => edgeStyleOf(r) === s).length;

  // ---- tools
  const [traceWho, setTraceWho] = useState("morgan-stark");
  const [traceDir, setTraceDir] = useState<TraceMode>("ancestors");
  const [linkA, setLinkA] = useState("kamala-khan");
  const [linkB, setLinkB] = useState("aisha");
  const link = useMemo(() => {
    const a = people.get(linkA)!;
    const b = people.get(linkB)!;
    if (a.universe !== b.universe) return { kind: "continuity" as const, a, b };
    const path = connectionPath(linkA, linkB, relations);
    return path ? { kind: "path" as const, a, b, path } : { kind: "none" as const, a, b };
  }, [linkA, linkB, people, relations]);

  const featured = families.filter((f) => f.featured && !f.collection);
  const collections = Object.entries(COLLECTIONS).map(([id, c]) => ({ id, ...c, families: families.filter((f) => f.collection === id) }));
  const sameUniverse = families.filter((f) => f.universe === family.universe);
  const collection = family.collection ? collections.find((c) => c.id === family.collection) : null;
  const versions = selected
    ? view.people
        .filter((p) => p.identity && p.identity === people.get(selected)?.identity && p.id !== selected)
        .map((p) => ({ person: p, family: familyOf.get(p.id)! }))
        .filter((v) => v.family)
    : [];

  const peopleOptions = (
    <>
      {[...families]
        .sort((a, b) => sortName(a.name).localeCompare(sortName(b.name)))
        .map((f) => (
          <optgroup key={f.id} label={f.name}>
            {f.members.map((m) => (
              <option key={m} value={m}>
                {people.get(m)!.name}
                {people.get(m)!.alias ? ` (${people.get(m)!.alias})` : ""}
              </option>
            ))}
          </optgroup>
        ))}
    </>
  );

  const stats: [string, string][] = [
    [`${families.length}`, "family trees"],
    [`${view.people.length}`, "people"],
    [`${relations.length}`, "relationships"],
    [`${universeIds.length}`, "continuities"],
  ];

  return (
    <div className="flex flex-col gap-14">
      {/* ---------------- Hero */}
      <header className="lineage-hero relative isolate overflow-hidden rounded-[var(--radius-lg)] px-5 py-12 sm:px-10 sm:py-16">
        <p className="eyebrow text-accent">Legacy &amp; Lineage</p>
        <h1 className="display mt-2 text-6xl leading-[0.9] sm:text-8xl">
          Marvel <span className="text-accent">Legacies</span>
        </h1>
        <p className="text-muted mt-4 max-w-2xl text-base sm:text-lg">Explore the bloodlines, families and generations that shape the Marvel multiverse.</p>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
          {stats.map(([v, l]) => (
            <div key={l}>
              <dt className="sr-only">{l}</dt>
              <dd>
                <span className="display text-3xl">{v}</span> <span className="text-dim text-sm">{l}</span>
              </dd>
            </div>
          ))}
        </dl>

        <div className="relative mt-8 max-w-2xl" data-testid="lineage-search">
          <Search className="text-dim pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <input
            type="search"
            className="field !h-12 !pl-10 !text-base"
            placeholder="Search a character, family or universe"
            aria-label="Search a character, family or universe"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results) {
                const p = results.ps[0] ?? null;
                const f = p ? familyOf.get(p.id)!.id : results.fs[0]?.id;
                if (f) {
                  open(f, p?.id ?? null);
                  setQuery("");
                }
              }
              if (e.key === "Escape") setQuery("");
            }}
          />
          {results && (
            <div className="glass absolute inset-x-0 top-full z-30 mt-2 max-h-[60vh] overflow-auto p-2" role="listbox" aria-label="Search results">
              {!results.ps.length && !results.fs.length && !results.us.length && <p className="text-dim p-3 text-sm">Nobody found. Only families shown on screen are included.</p>}
              {results.ps.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-white/5"
                  onClick={() => (open(familyOf.get(p.id)!.id, p.id), setQuery(""))}
                >
                  <span className="size-9 shrink-0">
                    <CharacterPicture person={p} color={universes[p.universe].color} size={36} className="size-9 text-[10px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {p.name}
                      {p.alias && <span className="text-dim font-normal"> · {p.alias}</span>}
                    </span>
                    <span className="text-dim block truncate text-xs">
                      {familyOf.get(p.id)?.name} · {universes[p.universe].label}
                    </span>
                  </span>
                </button>
              ))}
              {results.fs.map((f) => (
                <button key={f.id} type="button" role="option" aria-selected={false} className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-white/5" onClick={() => (open(f.id), setQuery(""))}>
                  <Waypoints className="text-accent size-4 shrink-0" />
                  <span className="text-sm">
                    {f.name} <span className="text-dim text-xs">· family tree</span>
                  </span>
                </button>
              ))}
              {results.us.map(([id, u]) => (
                <button
                  key={id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-white/5"
                  onClick={() => {
                    setBrowse("universe");
                    setBrowseUniverse(id);
                    open(families.find((f) => f.universe === id)!.id);
                    setQuery("");
                  }}
                >
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: u.color }} />
                  <span className="text-sm">
                    {u.label} <span className="text-dim text-xs">· {families.filter((f) => f.universe === id).length} families</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* ---------------- Featured */}
      <section aria-labelledby="featured-families">
        <h2 id="featured-families" className="display text-3xl">
          Featured family trees
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="featured-families">
          {[...featured.map((f) => ({ key: f.id, name: f.name, tagline: f.tagline, target: f, extra: null as string | null })), ...collections.map((c) => ({ key: c.id, name: c.name, tagline: c.tagline, target: c.families[0], extra: `${c.families.length} families` }))].map(
            ({ key, name, tagline, target, extra }) => {
              const u = universes[target.universe];
              const faces = target.members.map((m) => people.get(m)!).slice(0, 4);
              return (
                <button key={key} type="button" className="card lineage-feature group p-4 text-left" data-family-card={key} onClick={() => open(target.id)} style={{ ["--uc" as string]: u.color }}>
                  <div className="flex -space-x-3">
                    {faces.map((p) => (
                      <span key={p.id} className="ring-bg size-11 rounded-full ring-2">
                        <CharacterPicture person={p} color={u.color} size={44} className="size-11 text-[10px]" />
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 font-semibold group-hover:text-white">{name}</p>
                  <p className="text-dim mt-1 line-clamp-2 text-xs">{tagline}</p>
                  <p className="mt-3 text-[11px] tracking-wide uppercase" style={{ color: u.color }}>
                    {extra ?? `${u.label} · ${target.members.length} people`}
                  </p>
                </button>
              );
            },
          )}
        </div>
      </section>

      {/* ---------------- Tree */}
      <section ref={treeSection} className="scroll-mt-20" aria-labelledby="tree-title" data-testid="lineage-viewer">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow" style={{ color: universe.color }}>
              {universe.label}
            </p>
            <h2 id="tree-title" className="display mt-1 text-4xl sm:text-5xl">
              {family.name}
            </h2>
            <p className="text-muted mt-1 max-w-2xl text-sm">{family.tagline}</p>
          </div>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-dim">Continuity</span>
            <select
              className="field !w-auto min-w-[16rem]"
              value={family.universe}
              onChange={(e) => open(families.find((f) => f.universe === e.target.value && f.featured)?.id ?? families.find((f) => f.universe === e.target.value)!.id, null, { scroll: false })}
              data-testid="continuity-switch"
            >
              {universeIds.map((id) => (
                <option key={id} value={id}>
                  {universes[id].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {(sameUniverse.length > 1 || collection) && (
          <div className="-mx-4 mt-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <span className="text-dim mr-1 shrink-0 text-xs">{collection ? collection.name : "Also in this continuity"}:</span>
            {(collection ? collection.families : sameUniverse).map((f) => (
              <button key={f.id} type="button" className="chip shrink-0" aria-pressed={f.id === familyId} onClick={() => open(f.id, null, { scroll: false })}>
                {collection && f.universe !== family.universe && <span className="size-2 rounded-full" style={{ background: universes[f.universe].color }} />}
                {f.name.replace(/^The /, "")}
              </button>
            ))}
          </div>
        )}

        {/* Legend with line toggles */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Relationship types" data-testid="lineage-legend">
          {EDGE_STYLES.map((s) => (
            <button
              key={s}
              type="button"
              className={cn("chip", hiddenStyles.has(s) && "opacity-45 line-through")}
              aria-pressed={!hiddenStyles.has(s)}
              data-style={s}
              onClick={() =>
                setHiddenStyles((h) => {
                  const n = new Set(h);
                  if (n.has(s)) n.delete(s);
                  else n.add(s);
                  return n;
                })
              }
              title={hiddenStyles.has(s) ? "Show these lines" : "Hide these lines"}
            >
              <EdgeSample style={s} />
              {EDGE_STYLE_LABEL[s]}
            </button>
          ))}
          {collapsed.length > 0 && (
            <button type="button" className="chip text-accent ml-auto" onClick={() => setCollapsedBy((c) => ({ ...c, [familyId]: [] }))}>
              Expand all branches
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <FamilyTree
            key={familyId}
            family={family}
            people={people}
            relations={famRels}
            universe={universe}
            projects={projects}
            selected={selected}
            onSelect={select}
            collapsed={collapsed}
            onToggleCollapse={toggleCollapse}
            trace={trace}
            hiddenStyles={hiddenStyles}
            pathIds={pathIds}
            focusRequest={focusRequest}
          />
          <aside className="card max-h-[680px] overflow-auto p-5" aria-label="Details">
            {selected && people.get(selected) ? (
              <PersonPanel
                person={people.get(selected)!}
                family={family}
                people={people}
                relations={universeRels}
                universe={universe}
                universes={universes}
                projects={projects}
                versions={versions}
                trace={trace}
                onTrace={(m) => {
                  setTrace(m);
                  setPathIds(null);
                }}
                onSelect={(id) => {
                  const f = familyOf.get(id)!;
                  if (f.id !== familyId) open(f.id, id, { scroll: false });
                  else {
                    select(id);
                    if (collapsed.length) setCollapsedBy((c) => ({ ...c, [familyId]: [] }));
                    setFocusRequest((r) => ({ id, n: (r?.n ?? 0) + 1 }));
                  }
                }}
                branchCollapsed={descendantsOf(selected, famRels).size ? collapsed.includes(selected) : null}
                onToggleBranch={() => toggleCollapse(selected)}
                onSwitch={(f, p) => open(f, p, { scroll: false })}
                onClose={() => select(null)}
              />
            ) : (
              <div className="flex flex-col gap-4" data-testid="lineage-overview">
                <div>
                  <p className="eyebrow">About this tree</p>
                  <p className="text-muted mt-2 text-sm leading-relaxed">{family.tagline}</p>
                </div>
                <dl className="grid grid-cols-3 gap-2 text-center">
                  {[
                    [family.members.length, "people"],
                    [famRels.length, "links"],
                    [new Set(famRels.map((r) => r.project)).size, "projects"],
                  ].map(([v, l]) => (
                    <div key={l} className="bg-raised rounded-md p-2">
                      <dd className="display text-2xl">{v}</dd>
                      <dt className="text-dim text-[11px]">{l}</dt>
                    </div>
                  ))}
                </dl>
                <div>
                  <p className="eyebrow mb-2">Members</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {family.members.map((m) => (
                      <li key={m}>
                        <button type="button" className="chip" onClick={() => (select(m), setFocusRequest((r) => ({ id: m, n: (r?.n ?? 0) + 1 })))}>
                          {people.get(m)!.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-dim text-xs leading-relaxed">
                  Only relationships shown on screen in this continuity are included; each one links to the project that shows it. Relatives the films and series
                  never name are left out rather than guessed.
                </p>
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* ---------------- Tools */}
      <section className="grid gap-4 lg:grid-cols-2" aria-label="Lineage tools">
        <div className="card p-5" data-testid="trace-tool">
          <h2 className="display text-3xl">Trace the Bloodline</h2>
          <p className="text-dim mt-1 text-sm">Pick anyone and follow their ancestry or descendants through the tree.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1 text-xs">
              <span className="text-dim">Character</span>
              <select className="field" value={traceWho} onChange={(e) => setTraceWho(e.target.value)} data-testid="trace-person">
                {peopleOptions}
              </select>
            </label>
            <div className="flex gap-1.5" role="group" aria-label="Direction">
              {(
                [
                  ["ancestors", "Ancestry"],
                  ["descendants", "Descendants"],
                  ["both", "Both"],
                ] as const
              ).map(([m, l]) => (
                <button key={m} type="button" className="chip" aria-pressed={traceDir === m} onClick={() => setTraceDir(m)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="chip text-fg mt-4 !border-[var(--accent)] !px-4 !py-2 text-sm" onClick={() => open(familyOf.get(traceWho)!.id, traceWho, { trace: traceDir })} data-testid="trace-go">
            Trace in the tree <ArrowRight className="size-3.5" />
          </button>
        </div>

        <div className="card p-5" data-testid="connection-tool">
          <h2 className="display text-3xl">Find a connection</h2>
          <p className="text-dim mt-1 text-sm">How are two people related? Only relationships within one continuity count.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(
              [
                ["From", linkA, setLinkA, "link-a"],
                ["To", linkB, setLinkB, "link-b"],
              ] as const
            ).map(([l, v, set, id]) => (
              <label key={l} className="flex flex-col gap-1 text-xs">
                <span className="text-dim">{l}</span>
                <select className="field" value={v} onChange={(e) => set(e.target.value)} data-testid={id}>
                  {peopleOptions}
                </select>
              </label>
            ))}
          </div>
          <div className="mt-4 text-sm" data-testid="connection-result" aria-live="polite">
            {link.kind === "continuity" && (
              <p className="text-muted">
                {link.a.name} ({universes[link.a.universe].name}) and {link.b.name} ({universes[link.b.universe].name}) belong to different continuities. Their
                families are kept apart and never connected.
              </p>
            )}
            {link.kind === "none" && <p className="text-muted">No family connection between {link.a.name} and {link.b.name} is shown on screen.</p>}
            {link.kind === "path" && link.path.length === 0 && <p className="text-muted">Pick two different people.</p>}
            {link.kind === "path" && link.path.length > 0 && (
              <>
                <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
                  <li className="font-semibold">{link.a.name}</li>
                  {link.path.map((s) => (
                    <li key={`${s.from}-${s.to}`} className="contents">
                      <span className="text-dim text-xs">is {relationPhrase(s.rel, s.from)}</span>
                      <span className="font-semibold">{people.get(s.to)!.name}</span>
                      {s.to !== linkB && <span className="text-dim text-xs">, who</span>}
                    </li>
                  ))}
                </ol>
                <p className="text-dim mt-2 text-xs">
                  {link.path.length} step{link.path.length > 1 ? "s" : ""}.{" "}
                  {familyOf.get(linkA)?.id === familyOf.get(linkB)?.id && (
                    <button type="button" className="link" onClick={() => open(familyOf.get(linkA)!.id, linkA, { path: [linkA, ...link.path.map((s) => s.to)] })}>
                      Show the path in the tree
                    </button>
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ---------------- Browse */}
      <section aria-labelledby="browse-families">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="browse-families" className="display text-3xl">
            Browse the archive
          </h2>
          <div className="flex gap-1.5" role="tablist" aria-label="Browse by">
            {(
              [
                ["universe", "By universe"],
                ["relationship", "By relationship"],
                ["az", "A–Z"],
              ] as const
            ).map(([id, l]) => (
              <button key={id} type="button" role="tab" aria-selected={browse === id} className="chip" data-active={browse === id} onClick={() => setBrowse(id)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4" data-testid="lineage-browse">
          {browse === "universe" && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {universeIds.map((id) => (
                  <button key={id} type="button" className="chip" aria-pressed={browseUniverse === id} onClick={() => setBrowseUniverse(id)}>
                    <span className="size-2 rounded-full" style={{ background: universes[id].color }} />
                    {universes[id].label}
                    <span className="text-dim">{families.filter((f) => f.universe === id).length}</span>
                  </button>
                ))}
              </div>
              <FamilyList items={families.filter((f) => f.universe === browseUniverse)} universes={universes} onOpen={(f) => open(f)} note={(f) => `${f.members.length} people`} />
            </>
          )}
          {browse === "relationship" && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {EDGE_STYLES.map((s) => {
                  const n = relations.filter((r) => edgeStyleOf(r) === s).length;
                  return (
                    <button key={s} type="button" className="chip" aria-pressed={browseStyle === s} onClick={() => setBrowseStyle(s)}>
                      <EdgeSample style={s} />
                      {EDGE_STYLE_LABEL[s]} <span className="text-dim">{n}</span>
                    </button>
                  );
                })}
              </div>
              {families.some((f) => styleCount(f, browseStyle)) ? (
                <FamilyList
                  items={families.filter((f) => styleCount(f, browseStyle))}
                  universes={universes}
                  onOpen={(f) => open(f)}
                  note={(f) => `${styleCount(f, browseStyle)} × ${EDGE_STYLE_LABEL[browseStyle].toLowerCase()}`}
                />
              ) : (
                <p className="text-dim mt-4 text-sm">
                  {browseStyle === "disputed" ? "No disputed relationships are recorded yet: every relationship here is shown on screen." : "None recorded."}
                </p>
              )}
            </>
          )}
          {browse === "az" && <FamilyList items={[...families].sort((a, b) => sortName(a.name).localeCompare(sortName(b.name)))} universes={universes} onOpen={(f) => open(f)} note={(f) => universes[f.universe].label} />}
        </div>
      </section>

      <section className="card text-muted p-5 text-sm leading-relaxed">
        <h2 className="display text-fg text-2xl">How these trees are built</h2>
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong className="text-fg">One continuity per tree.</strong> The MCU, the Fox X-Men films, Sony&apos;s Spider-Man films and the animated series each keep their own
            families. The same character in two continuities is two people, linked only by &ldquo;In other continuities&rdquo;.
          </li>
          <li>
            <strong className="text-fg">Shown on screen.</strong> Every relationship names the film or series that shows it. Relatives who are never named (Hela&apos;s
            mother, the MCU&apos;s Uncle Ben) are left out rather than guessed.
          </li>
          <li>
            <strong className="text-fg">Comics are not included yet.</strong> This site covers films and series, so comics-only family members such as Valeria Richards,
            Rachel Summers and Hope Summers do not appear.
          </li>
          <li>
            <strong className="text-fg">Confidence.</strong> Relationships that are reported or disputed rather than shown would be drawn with a dotted line and labelled; every
            one recorded so far is shown on screen.
          </li>
        </ul>
      </section>
    </div>
  );
}

function FamilyList({ items, universes, onOpen, note }: { items: Family[]; universes: Record<string, UniverseInfo>; onOpen: (id: string) => void; note: (f: Family) => string }) {
  return (
    <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((f) => (
        <li key={f.id}>
          <button type="button" className="card flex w-full items-center gap-3 p-3 text-left" onClick={() => onOpen(f.id)} data-family-link={f.id}>
            <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: universes[f.universe].color }} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{f.name}</span>
              <span className="text-dim block truncate text-xs">{note(f)}</span>
            </span>
            <ArrowRight className="text-dim size-4 shrink-0" />
          </button>
        </li>
      ))}
    </ul>
  );
}
