import type { Metadata } from "next";
import { Page } from "@/components/bits";
import { LegacyExplorer, type LineageView } from "@/components/lineage/legacy-explorer";
import { getDataset } from "@/lib/data";
import { earthNumber, universeLabel } from "@/lib/designations";
import { LINEAGE, resolvePeople } from "@/lib/legacy-lineage";

export const metadata: Metadata = {
  title: "Legacy & Lineage",
  description: "Marvel family trees: bloodlines, adoptions, marriages and clones, kept separate for every film and series continuity.",
};

/** Node labels for continuities without an official Earth number. */
const SHORT: Record<string, string> = { "fox-x-men": "Fox X-Men films" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function LegacyPage({ searchParams }: PageProps<"/legacy">) {
  const [data, params] = await Promise.all([getDataset(), searchParams]);
  const people = resolvePeople(data.characters);

  const used = new Set(LINEAGE.people.map((p) => p.universe));
  const universes: LineageView["universes"] = Object.fromEntries(
    data.universes
      .filter((u) => used.has(u.id))
      .map((u) => [u.id, { name: u.name, label: universeLabel(u), short: earthNumber(u) ?? SHORT[u.id] ?? u.name, color: u.color }]),
  );

  const wanted = new Set([...LINEAGE.relations.map((r) => r.project), ...people.flatMap((p) => [...p.appearances, ...(p.died ? [p.died] : [])])]);
  const projects: LineageView["projects"] = Object.fromEntries(
    data.projects.filter((p) => wanted.has(p.id)).map((p) => [p.id, { title: p.title, year: p.release?.slice(0, 4) ?? null }]),
  );

  const view: LineageView = { people, families: LINEAGE.families, relations: LINEAGE.relations, universes, projects };
  return (
    <Page className="max-w-[1440px]">
      <LegacyExplorer view={view} initialFamily={one(params.family)} initialPerson={one(params.person)} />
    </Page>
  );
}
