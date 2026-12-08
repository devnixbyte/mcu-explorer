import type { Metadata } from "next";
import { Page } from "@/components/bits";
import { TimelineExplorer } from "@/components/timeline-explorer";
import { WatchGuide, type SharedList } from "@/components/watch/watch-guide";
import { getDataset } from "@/lib/data";
import { todayIso } from "@/lib/derive";
import { universeView } from "@/lib/views";

export const metadata: Metadata = { title: "Watch Guide" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function WatchGuidePage(props: PageProps<"/watch-guide">) {
  const params = await props.searchParams;
  // The page reads only project, universe, season and connection fields, so the trimmed view is enough.
  const data = universeView(await getDataset());
  const list = one(params.list);
  // A shared watchlist link (?name=…&list=id,id,…): offered for import, never applied silently.
  const shared: SharedList | null = list
    ? { name: (one(params.name) ?? "Shared watchlist").slice(0, 80), items: list.split(",").slice(0, 300) }
    : null;
  const today = todayIso();
  return (
    <Page>
      <WatchGuide data={data} today={today} shared={shared} />

      {/* Full viewing orders, for browsing; folded away so the watchlist stays the focus. */}
      <details className="card group mx-auto mt-10 max-w-5xl" aria-labelledby="paths">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
          <span>
            <span id="paths" className="block text-base font-semibold">
              Browse full viewing orders
            </span>
            <span className="text-muted block text-sm">Release order, story order, or one character&apos;s or universe&apos;s path, as a timeline.</span>
          </span>
          <span className="chip shrink-0 group-open:hidden">Show</span>
          <span className="chip hidden shrink-0 group-open:inline-flex">Hide</span>
        </summary>
        <div className="border-line border-t p-4 sm:p-5">
          <TimelineExplorer
            data={data}
            today={today}
            initialMode="essential"
            initialCharacter="peter-parker"
            initialUniverse="earth-10005"
            modes={["essential", "chronological", "release", "character", "universe"]}
          />
        </div>
      </details>
    </Page>
  );
}
