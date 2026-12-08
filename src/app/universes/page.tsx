import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/bits";
import { DesignationArchive } from "@/components/designation-archive";
import { SpiderVerseEarths } from "@/components/spider-verse-earths";
import { getDataset } from "@/lib/data";
import { designationsOf } from "@/lib/designations";

export const metadata: Metadata = {
  title: "Universe designation archive",
  description: "Every universe's official Earth number, where it appears, how it is established and the source behind it.",
};

export default async function UniversesPage() {
  const data = await getDataset();
  const all = data.universes.flatMap((u) => designationsOf(u));
  const n = (t: string) => all.filter((d) => d.type === t).length;
  const withPrimary = data.universes.filter((u) => u.earth.primary).length;
  const stats: [string, string, string][] = [
    [`${data.universes.length}`, "universes audited", "every universe record in the explorer"],
    [`${withPrimary}`, "official Earth numbers", "established on screen or in an official publication"],
    [`${n("on-screen")} · ${n("published")} · ${n("comics")}`, "on screen · published · comics", "designation records by how they are established"],
    [`${data.universes.length - withPrimary}`, "without a confirmed number", `${n("unconfirmed")} unconfirmed numbers kept as labelled alternates, never as primary`],
  ];
  return (
    <Page className="max-w-[1200px]">
      <PageHeader eyebrow="Reference" title="Universe designation archive">
        Each universe&apos;s Earth number where Marvel or Sony has established one, with where it appears and the source
        behind it. Numbers shown on screen, given in official publications, used only in the comics, and unconfirmed
        suggestions are kept apart; a universe without an established number says so instead of getting a guessed one.
      </PageHeader>
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([value, label, hint]) => (
          <div key={label} className="card p-4">
            <p className="display text-3xl">{value}</p>
            <p className="text-sm font-semibold">{label}</p>
            <p className="text-dim mt-1 text-xs">{hint}</p>
          </div>
        ))}
      </div>
      <DesignationArchive data={data} />
      <SpiderVerseEarths data={data} />
      <section className="card text-muted mt-8 p-5 text-sm leading-relaxed">
        <h2 className="display text-fg text-2xl">How designations are verified</h2>
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong className="text-fg">Official source inspected:</strong> the official page or publication itself was read
            during verification.
          </li>
          <li>
            <strong className="text-fg">Corroborated by reliable reporting:</strong> the designation appears in a film or a
            print handbook that our tools cannot inspect, and is reported consistently by reliable secondary sources.
          </li>
          <li>
            <strong className="text-fg">Not verified:</strong> found only in fan databases or reports that repeat them. Such
            numbers are listed for transparency but never used as a universe&apos;s designation.
          </li>
          <li>
            Marvel.com does not serve pages to automated tools, so official Marvel.com pages are cited where relevant but
            could not be machine-checked.
          </li>
        </ul>
      </section>
    </Page>
  );
}
