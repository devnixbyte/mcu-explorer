"use client";

import { selectableUniverses } from "@/lib/designations";
import {
  CONFIDENCE_COLOR,
  CONFIDENCE_LABEL,
  CONTINUITY_COLOR,
  CONTINUITY_LABEL,
  STATUS_COLOR,
  STATUS_LABEL,
  TYPE_LABEL,
  type Filters,
} from "@/lib/derive";
import { CONFIDENCES, CONTINUITIES, PROJECT_STATUSES, PROJECT_TYPES, type Dataset } from "@/lib/schema";

type ListKey = "continuity" | "confidence" | "status" | "type" | "universe" | "phase" | "storyline";

export const activeFilterCount = (f: Filters) =>
  (["continuity", "confidence", "status", "type", "universe", "phase", "storyline"] as ListKey[]).reduce(
    (n, k) => n + (f[k]?.length ?? 0),
    0,
  ) +
  (f.character ? 1 : 0) +
  (f.from ? 1 : 0) +
  (f.to ? 1 : 0) +
  (f.q ? 1 : 0);

/** The shared filter controls: canon continuity and confidence, status, type, universe, phase, storyline, character, year. */
export function FilterPanel({
  data,
  value,
  onChange,
}: {
  data: Pick<Dataset, "universes" | "storylines" | "characters">;
  value: Filters;
  onChange: (f: Filters) => void;
}) {
  const toggle = (key: ListKey, v: string) => {
    const cur = value[key] ?? [];
    onChange({ ...value, [key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] });
  };
  const group = (title: string, k: ListKey, options: { id: string; label: string; color?: string }[]) => (
    <fieldset key={k}>
      <legend className="eyebrow mb-2">{title}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className="chip"
            aria-pressed={value[k]?.includes(o.id) ?? false}
            onClick={() => toggle(k, o.id)}
          >
            {o.color && <span className="size-2 rounded-full" style={{ background: o.color }} />}
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="flex flex-col gap-5">
      {group(
        "Canon classification",
        "continuity",
        CONTINUITIES.map((c) => ({ id: c, label: CONTINUITY_LABEL[c], color: CONTINUITY_COLOR[c] })),
      )}
      {group(
        "Canon confidence",
        "confidence",
        CONFIDENCES.map((c) => ({ id: c, label: CONFIDENCE_LABEL[c], color: CONFIDENCE_COLOR[c] })),
      )}
      {group(
        "Status",
        "status",
        PROJECT_STATUSES.map((st) => ({ id: st, label: STATUS_LABEL[st], color: STATUS_COLOR[st] })),
      )}
      {group(
        "Project type",
        "type",
        PROJECT_TYPES.map((t) => ({ id: t as string, label: TYPE_LABEL[t] })),
      )}
      {group("Phase", "phase", [
        ...[1, 2, 3, 4, 5, 6].map((p) => ({ id: String(p), label: `Phase ${p}` })),
        { id: "none", label: "Outside the phases" },
      ])}
      {group(
        "Universe",
        "universe",
        selectableUniverses(data).map((u) => ({ id: u.id, label: u.name, color: u.color })),
      )}
      {group(
        "Storyline",
        "storyline",
        data.storylines.map((s) => ({ id: s.id, label: s.name })),
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="col-span-2">
          <span className="eyebrow mb-2 block">Character</span>
          <select
            className="field"
            value={value.character ?? ""}
            onChange={(e) => onChange({ ...value, character: e.target.value || undefined })}
          >
            <option value="">Any character</option>
            {[...data.characters]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        {(["from", "to"] as const).map((k) => (
          <label key={k}>
            <span className="eyebrow mb-2 block">{k === "from" ? "Released from" : "Released to"}</span>
            <input
              className="field"
              type="number"
              inputMode="numeric"
              min={1990}
              max={2030}
              placeholder={k === "from" ? "1992" : "2028"}
              value={value[k] ?? ""}
              onChange={(e) => onChange({ ...value, [k]: e.target.value ? Number(e.target.value) : undefined })}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
