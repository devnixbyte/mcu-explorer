import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/bits";
import { ProjectsBrowser } from "@/components/projects-browser";
import { getDataset } from "@/lib/data";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  const [data, params] = await Promise.all([getDataset(), searchParams]);
  const list = (k: string) => {
    const v = params[k];
    return v ? (Array.isArray(v) ? v : v.split(",")) : undefined;
  };
  const one = (k: string) => list(k)?.[0];
  return (
    <Page>
      <PageHeader eyebrow="Database" title="Every project">
        {data.projects.length} films, series, specials and animated projects — Marvel Studios releases alongside the
        Fox, Sony and Marvel Television productions they connect to. Each one carries a status, a canon classification
        and how firmly that classification is established.
      </PageHeader>
      <ProjectsBrowser
        data={data}
        initial={{
          continuity: list("continuity"),
          confidence: list("confidence"),
          status: list("status"),
          type: list("type"),
          universe: list("universe"),
          phase: list("phase"),
          storyline: list("storyline"),
          character: one("character"),
          q: one("q"),
        }}
      />
    </Page>
  );
}
