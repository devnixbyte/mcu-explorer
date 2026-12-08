import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/bits";
import { CharactersBrowser } from "@/components/characters-browser";
import { getDataset } from "@/lib/data";

export const metadata: Metadata = { title: "Characters" };

export default async function CharactersPage() {
  const data = await getDataset();
  return (
    <Page>
      <PageHeader eyebrow="Database" title="Characters">
        {data.characters.length} characters across every universe. Open one to follow their appearances, or trace them
        across the graph.
      </PageHeader>
      <CharactersBrowser data={data} />
    </Page>
  );
}
