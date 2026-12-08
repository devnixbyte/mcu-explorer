"use client";

import { CircleHelp, ExternalLink, MapPin, TvMinimalPlay } from "lucide-react";
import { useRegion } from "@/lib/region";
import { answerFor, TYPE_LABEL, type Provider, type ProjectStreaming, type StreamingRecord } from "@/lib/streaming/schema";
import { cn } from "@/lib/utils";

export interface StreamingMetaProps {
  providers: Provider[];
  regions: [string, string][];
  defaultRegion: string;
}

const MODEL_LABEL: Record<Provider["model"], string> = {
  subscription: "Subscription service",
  store: "Store · rent or buy",
  mixed: "Subscription, rent or buy",
  free: "Free with ads",
};

const date = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function Badge({ provider }: { provider: Provider }) {
  return provider.logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- tiny provider logo from the licensed source
    <img src={provider.logo} alt="" width={36} height={36} loading="lazy" className="size-9 shrink-0 rounded-lg object-cover" />
  ) : (
    <span
      aria-hidden
      className="display grid size-9 shrink-0 place-items-center rounded-lg text-sm text-white"
      style={{ background: `linear-gradient(135deg, ${provider.color}, color-mix(in oklab, ${provider.color} 55%, black))` }}
    >
      {provider.short}
    </span>
  );
}

function ProviderCard({ record, provider, regionName, listed }: { record: StreamingRecord; provider: Provider; regionName: string; listed: boolean }) {
  const kind = listed ? MODEL_LABEL[provider.model] : TYPE_LABEL[record.type!];
  const action = listed ? "Open title page" : record.type === "rent" ? "Rent" : record.type === "buy" ? "Buy" : "Watch";
  return (
    <li className="border-line flex flex-col gap-3 rounded-xl border bg-black/25 p-3" data-testid="provider-card" data-provider={provider.id}>
      <div className="flex items-center gap-3">
        <Badge provider={provider} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{provider.name}</p>
          <p className={cn("text-[11px]", listed ? "text-dim" : "text-emerald-400")}>{kind}</p>
        </div>
      </div>
      <p className="text-dim text-[11px] leading-relaxed">
        {listed ? (
          <>Listed on {provider.name}. Whether it is offered in {regionName} was not checked.</>
        ) : (
          <>
            {regionName} · verified {date(record.checked)}
          </>
        )}
        {record.note && <> · {record.note}</>}
      </p>
      <a
        href={record.url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className={cn("chip mt-auto min-h-11 justify-center !text-fg sm:min-h-9", !listed && "!border-accent/60")}
        aria-label={`${action}: ${provider.name}${record.urlKind === "aggregator" ? " (via the availability source)" : ""} (opens in a new tab)`}
      >
        {action}
        {record.urlKind === "aggregator" && <span className="text-dim">· via TMDB</span>}
        <ExternalLink className="size-3" />
      </a>
    </li>
  );
}

/** Where to watch one project, in the reader's chosen region. */
export function WhereToWatch({
  data,
  meta,
  released,
  compact = false,
}: {
  data: ProjectStreaming;
  meta: StreamingMetaProps;
  released: boolean;
  compact?: boolean;
}) {
  const [region, setRegion] = useRegion(meta.defaultRegion, meta.regions.map(([c]) => c));
  const regionName = meta.regions.find(([c]) => c === region)?.[1] ?? region;
  const providers = new Map(meta.providers.map((p) => [p.id, p]));
  const answer = answerFor(data, meta.providers, region, released);
  const grid = cn("grid gap-2", compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3");

  return (
    <div data-testid="where-to-watch" data-state={answer.state} data-region={region}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {!compact && (
          <p className="text-muted text-sm">
            Legitimate places to stream, rent or buy it. Availability differs by country.
          </p>
        )}
        <label className="flex items-center gap-2 text-xs">
          <MapPin className="text-dim size-3.5" aria-hidden />
          <span className="text-dim">Region</span>
          <select className="field !w-auto !py-1.5" value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Streaming region">
            {meta.regions.map(([c, n]) => (
              <option key={c} value={c}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      {answer.state === "unreleased" && (
        <p className="text-muted text-sm">Not released yet. Places to watch appear here once it is out.</p>
      )}

      {answer.state === "verified" && (
        <div className="flex flex-col gap-4">
          {answer.groups.map((g) => (
            <div key={g.type}>
              <p className="eyebrow mb-2">{TYPE_LABEL[g.type]}</p>
              <ul className={grid}>
                {g.records.map((r) => providers.get(r.provider) && <ProviderCard key={r.id} record={r} provider={providers.get(r.provider)!} regionName={regionName} listed={false} />)}
              </ul>
            </div>
          ))}
          <p className="text-dim text-[11px]">Regional availability by JustWatch via TMDB, checked {date(answer.checked)}.</p>
        </div>
      )}

      {answer.state === "not-available" && (
        <p className="text-muted text-sm">
          <span className="text-fg font-medium">Not available in {regionName}.</span> No streaming, rental or purchase options were
          listed for {regionName} when last checked ({date(answer.checked)}).
        </p>
      )}

      {answer.state === "unknown" &&
        (answer.listed.length ? (
          <div className="flex flex-col gap-3">
            <p className="flex items-start gap-2 rounded-lg border border-amber-300/25 bg-amber-300/5 px-3 py-2 text-xs text-amber-200">
              <CircleHelp className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                <strong className="font-semibold">Availability in {regionName} not verified.</strong> These services have a page for this
                title. Catalogues change by country and over time, so check the page before you subscribe or pay.
              </span>
            </p>
            <ul className={grid}>
              {answer.listed.map((r) => providers.get(r.provider) && <ProviderCard key={r.id} record={r} provider={providers.get(r.provider)!} regionName={regionName} listed />)}
            </ul>
            <p className="text-dim text-[11px]">Title pages from Wikidata, last refreshed {date(answer.listed.map((r) => r.checked).sort().at(-1)!)}.</p>
          </div>
        ) : (
          <p className="text-muted flex items-center gap-2 text-sm">
            <TvMinimalPlay className="text-dim size-4" aria-hidden />
            No verified streaming availability found in your region.
          </p>
        ))}
    </div>
  );
}
