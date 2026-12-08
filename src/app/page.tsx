import { UniverseExplorer } from "@/components/graph/universe-explorer";
import { getDataset } from "@/lib/data";
import { universeByDesignation } from "@/lib/designations";
import { graphPreview } from "@/lib/graph-preview";
import { upcomingReleases } from "@/lib/upcoming-releases";
import { universeView } from "@/lib/views";

export default async function UniversePage({ searchParams }: PageProps<"/">) {
  const [data, params] = await Promise.all([getDataset(), searchParams]);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  // ?universe=earth-10005, or ?earth=10005 / ?earth=Earth-10005 by official designation.
  const earth = one(params.earth);
  const universe = one(params.universe) ?? (earth ? universeByDesignation(data, earth)?.id : undefined);
  const view = universeView(data);
  // The default overview is drawn in the first response; a focused or filtered view waits for the graph.
  // Both layouts are drawn; CSS shows the one matching the screen (portrait phones get the tall layout).
  const preview =
    !universe && !one(params.focus) && !one(params.character) ? { wide: graphPreview(view, "wide"), tall: graphPreview(view, "tall") } : undefined;
  return <UniverseExplorer data={view} preview={preview} initialFocus={one(params.focus)} initialCharacter={one(params.character)} initialUniverse={universe} upcoming={upcomingReleases(data)} />;
}
