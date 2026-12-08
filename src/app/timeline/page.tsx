import type { Metadata } from "next";
import { TimelineView } from "@/components/timeline/timeline-view";
import { getDataset } from "@/lib/data";
import { todayIso } from "@/lib/derive";
import { settingsFromParams } from "@/lib/timeline/settings";
import { MODES, type TimelineMode } from "@/lib/timeline-modes";

export const metadata: Metadata = {
  title: "Timeline",
  description: "The Marvel multiverse in time: every universe on its own lane, with branch points and crossings, in release, in-universe or episode order.",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function TimelinePage({ searchParams }: PageProps<"/timeline">) {
  const [data, params] = await Promise.all([getDataset(), searchParams]);
  // Older links (?mode=character, ?mode=episodes …) open the list view in that mode.
  const legacyMode = MODES.find((m) => m.id === one(params.mode))?.id as TimelineMode | undefined;
  const settings = settingsFromParams(
    { view: one(params.view) ?? (legacyMode ? "list" : undefined), order: one(params.order), universe: one(params.universe) },
    data.universes.map((u) => u.id),
  );
  return (
    <TimelineView
      data={data}
      today={todayIso()}
      initial={{
        settings,
        focus: one(params.focus) ?? null,
        listMode: legacyMode ?? "release",
        character: data.characters.find((c) => c.id === one(params.character))?.id ?? "tony-stark",
        viewChosen: !!one(params.view) || !!legacyMode,
      }}
    />
  );
}
