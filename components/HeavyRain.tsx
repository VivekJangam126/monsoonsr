"use client";

import { useState } from "react";
import {
  ALERT_RULES,
  CONFIDENCE_LABELS,
  MIN_CELLS_FOR_DISTRICT_HIT,
  N,
  type AlertLevel,
  type Confidence,
  type DistrictStat,
  type ScenarioResult,
  type World,
} from "@/lib/simulate";
import type { Theme } from "@/lib/theme";
import { FieldMap } from "./FieldMap";
import { AlertBadge, Card, ConfidenceBadge, Legend, MapKey, SIMULATED_LABEL, mm, pct } from "./ui";

type SortKey = "name" | "expected" | "chance" | "confidence" | "alert";
type SortDir = "asc" | "desc";

const CONFIDENCE_RANK: Record<Confidence, number> = { High: 3, Medium: 2, Low: 1 };
const ALERT_RANK: Record<AlertLevel, number> = { Severe: 3, Warning: 2, Watch: 1, None: 0 };

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "name", label: "District" },
  { key: "expected", label: "Expected rain", numeric: true },
  { key: "chance", label: "Chance of heavy rain", numeric: true },
  { key: "confidence", label: "Confidence" },
  { key: "alert", label: "Alert level" },
];

export function sortStats(stats: DistrictStat[], key: SortKey, dir: SortDir): DistrictStat[] {
  const value = (s: DistrictStat): number | string =>
    key === "name" ? s.name : key === "confidence" ? CONFIDENCE_RANK[s.confidence] : key === "alert" ? ALERT_RANK[s.alert] : s[key];
  const sign = dir === "asc" ? 1 : -1;
  return [...stats].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    const primary = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
    if (primary !== 0) return primary * sign;
    return b.chance - a.chance || b.expected - a.expected || a.name.localeCompare(b.name);
  });
}

export function HeavyRainMap({
  sim,
  world,
  theme,
  probability,
  threshold,
  onThreshold,
  selected,
  stats,
}: {
  sim: ScenarioResult;
  world: World;
  theme: Theme;
  probability: Float32Array;
  threshold: number;
  onThreshold: (value: number) => void;
  selected: number | null;
  stats: DistrictStat[];
}) {
  let cellsAtRisk = 0;
  for (let i = 0; i < N * N; i++) if (probability[i] >= 0.5) cellsAtRisk++;
  const top = [...stats].sort((a, b) => b.chance - a.chance || b.expected - a.expected)[0];
  const summary =
    `Chance that rainfall exceeds ${threshold} millimetres per day, for each 25 km cell. ` +
    `${cellsAtRisk} of ${N * N} cells have a chance of 50 percent or more. ` +
    (top.chance > 0 ? `The district with the highest chance is ${top.name} at ${pct(top.chance)}. ` : "No district has a chance above zero. ") +
    "All values are simulated.";

  return (
    <section id="heavy-rain" aria-labelledby="heavy-rain-title" className="scroll-mt-36">
      <h2 id="heavy-rain-title" className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        Chance of heavy rain
      </h2>
      <p className="mt-2 text-base text-ink-2">
        Share of the 20 simulated maps in which a cell gets more than the threshold. Move the slider to change what counts as heavy rain.
      </p>
      <Card className="mt-6">
        <div className="mb-4">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="threshold" className="text-sm font-semibold text-ink">
              Heavy-rain threshold
            </label>
            <output htmlFor="threshold" className="text-lg font-semibold text-ink tabular">
              {threshold} mm/day
            </output>
          </div>
          <input
            id="threshold"
            type="range"
            min={50}
            max={200}
            step={5}
            value={threshold}
            onChange={(e) => onThreshold(Number(e.target.value))}
            aria-valuetext={`${threshold} millimetres per day`}
            className="mt-2 h-6 w-full cursor-pointer"
          />
          <div className="flex justify-between text-xs text-ink-2 tabular" aria-hidden>
            <span>50</span>
            <span>100</span>
            <span>150</span>
            <span>200</span>
          </div>
        </div>
        <FieldMap
          field={probability}
          kind="prob"
          theme={theme}
          world={world}
          selected={selected}
          showLabels
          label={`Chance of more than ${threshold} mm per day, ${SIMULATED_LABEL}`}
          summary={summary}
          fadeKey={sim.id}
          tooltip={(cell) => {
            const d = world.districtOf[cell];
            return [
              `${pct(probability[cell])} chance of more than ${threshold} mm`,
              `Ensemble mean ${mm(sim.mean[cell])} mm/day · confidence ${CONFIDENCE_LABELS[sim.cellConfidence[cell]]}`,
              d < 0 ? "Sea" : world.districts[d].name,
            ];
          }}
        />
        <div className="mt-4 space-y-2">
          <Legend kind="prob" theme={theme} title={`Chance of more than ${threshold} mm/day · ${SIMULATED_LABEL}`} />
          <MapKey />
        </div>
      </Card>
    </section>
  );
}

export function DistrictTable({
  stats,
  threshold,
  selected,
  onSelect,
}: {
  stats: DistrictStat[];
  threshold: number;
  selected: number | null;
  onSelect: (id: number | null) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("chance");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const rows = sortStats(stats, sortKey, sortDir);
  const toggle = (id: number) => onSelect(selected === id ? null : id);
  const setSort = (key: SortKey) => {
    if (key === sortKey) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  };

  return (
    <section id="districts" aria-labelledby="districts-title" className="scroll-mt-36">
      <h2 id="districts-title" className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        District ranking
      </h2>
      <p className="mt-2 text-base text-ink-2">
        One row per district, for a threshold of {threshold} mm/day. Select a district to highlight it on every map.
      </p>
      <Card className="mt-6">
        {/* Phones: cards */}
        <div className="md:hidden">
          <div className="mb-3 flex items-center gap-2">
            <label htmlFor="sort-by" className="text-sm font-medium text-ink-2">
              Sort by
            </label>
            <select
              id="sort-by"
              value={`${sortKey}:${sortDir}`}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(":") as [SortKey, SortDir];
                setSortKey(key);
                setSortDir(dir);
              }}
              className="h-9 rounded-lg border border-line bg-surface px-2 text-sm text-ink"
            >
              <option value="chance:desc">Chance of heavy rain, highest first</option>
              <option value="expected:desc">Expected rain, highest first</option>
              <option value="alert:desc">Alert level, most serious first</option>
              <option value="confidence:desc">Confidence, highest first</option>
              <option value="confidence:asc">Confidence, lowest first</option>
              <option value="name:asc">District name, A to Z</option>
            </select>
          </div>
          <ul className="grid gap-2">
            {rows.map((row) => {
              const active = row.id === selected;
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggle(row.id)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left ${active ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{row.name}</span>
                      <AlertBadge level={row.alert} />
                    </span>
                    <span className="mt-2 grid grid-cols-3 gap-2 text-sm">
                      <span>
                        <span className="block text-xs text-ink-2">Expected</span>
                        <span className="font-medium text-ink tabular">{mm(row.expected)} mm/day</span>
                      </span>
                      <span>
                        <span className="block text-xs text-ink-2">Chance</span>
                        <span className="font-medium text-ink tabular">{pct(row.chance)}</span>
                      </span>
                      <span>
                        <span className="block text-xs text-ink-2">Confidence</span>
                        <ConfidenceBadge confidence={row.confidence} />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Larger screens: sortable table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">
              District ranking for a heavy-rain threshold of {threshold} millimetres per day. Simulated values. Column headers sort the table.
            </caption>
            <thead>
              <tr className="border-b border-line">
                {COLUMNS.map((col) => {
                  const active = col.key === sortKey;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                      className={`p-0 font-semibold ${col.numeric ? "text-right" : "text-left"}`}
                    >
                      <button
                        type="button"
                        onClick={() => setSort(col.key)}
                        className={`inline-flex w-full items-center gap-1 px-2 py-2.5 text-ink-2 hover:text-ink ${col.numeric ? "justify-end" : ""}`}
                      >
                        {col.label}
                        <span aria-hidden className={`text-xs ${active ? "text-ink" : "opacity-40"}`}>
                          {active ? (sortDir === "asc" ? "▲" : "▼") : "↕"}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const active = row.id === selected;
                return (
                  <tr
                    key={row.id}
                    onClick={() => toggle(row.id)}
                    className={`cursor-pointer border-b border-line last:border-0 ${active ? "bg-accent-soft" : "hover:bg-surface-2"}`}
                  >
                    <th scope="row" className="px-2 py-2 text-left font-semibold text-ink">
                      <button
                        type="button"
                        aria-pressed={active}
                        aria-label={`${row.name}: ${active ? "remove highlight" : "highlight on the maps"}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle(row.id);
                        }}
                        className="rounded-sm underline-offset-4 hover:underline"
                      >
                        {row.name}
                      </button>
                    </th>
                    <td className="px-2 py-2 text-right text-ink tabular">{mm(row.expected)} mm/day</td>
                    <td className="px-2 py-2">
                      <span className="flex items-center justify-end gap-2">
                        <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-surface-2 lg:block" aria-hidden>
                          <span className="block h-full rounded-full bg-ink-2" style={{ width: `${row.chance * 100}%` }} />
                        </span>
                        <span className="w-10 text-right font-medium text-ink tabular">{pct(row.chance)}</span>
                      </span>
                    </td>
                    <td className="px-2 py-2">
                      <ConfidenceBadge confidence={row.confidence} />
                    </td>
                    <td className="px-2 py-2">
                      <AlertBadge level={row.alert} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 space-y-1 border-t border-line pt-3 text-xs text-ink-2">
          <p>
            <strong className="font-semibold text-ink">Chance of heavy rain:</strong> share of the 20 simulated maps in which at least{" "}
            {MIN_CELLS_FOR_DISTRICT_HIT} cells of the district (2,500 km²) exceed the threshold.
          </p>
          <p>
            <strong className="font-semibold text-ink">Confidence:</strong> High when the simulated maps agree closely, Low when they
            differ a lot.
          </p>
          <p>
            <strong className="font-semibold text-ink">Alert level:</strong>{" "}
            {ALERT_RULES.map((rule) => `${rule.level} at ${Math.round(rule.minChance * 100)}% or more`).join(", ")}. These rules are
            placeholders for the demo.
          </p>
        </div>
      </Card>
    </section>
  );
}
