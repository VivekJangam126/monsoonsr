"use client";

import { useEffect, useState } from "react";
import { MEMBERS, N, type ScenarioResult, type World } from "@/lib/simulate";
import type { Theme } from "@/lib/theme";
import { FieldMap } from "./FieldMap";
import { Card, Legend, Section, SIMULATED_LABEL, mm } from "./ui";

const SHOWN = 8;

export function EnsembleExplorer({
  sim,
  world,
  theme,
  selected,
  threshold,
}: {
  sim: ScenarioResult;
  world: World;
  theme: Theme;
  selected: number | null;
  threshold: number;
}) {
  /** null = ensemble mean. */
  const [member, setMember] = useState<number | null>(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setMember((m) => ((m ?? -1) + 1) % SHOWN), 900);
    return () => window.clearInterval(timer);
  }, [playing]);

  const field = member === null ? sim.mean : sim.members[member];
  const title = member === null ? "Average of all 20 maps" : `Map ${member + 1} of ${MEMBERS}`;
  let peak = 0;
  let above = 0;
  for (let i = 0; i < N * N; i++) {
    if (field[i] > peak) peak = field[i];
    if (field[i] > threshold) above++;
  }

  return (
    <Section
      id="ensemble"
      title="Ensemble explorer"
      intro="A coarse forecast is consistent with many different fine-scale maps. These are 8 of the 20 simulated ones. Where they agree, confidence is high; where they differ, it is low."
    >
      <Card>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink" aria-live="polite">
                {title}
              </h3>
              <span className="text-xs text-ink-2">{SIMULATED_LABEL}</span>
            </div>
            <FieldMap
              field={field}
              kind="rain"
              max={sim.scaleMax}
              theme={theme}
              world={world}
              selected={selected}
              label={`${title}, ${SIMULATED_LABEL}`}
              summary={`${title}. The wettest cell has ${mm(peak)} millimetres per day and ${above} cells exceed ${threshold} millimetres per day. All values are simulated.`}
              fadeKey={sim.id}
              tooltip={(cell) => {
                const d = world.districtOf[cell];
                return [`${mm(field[cell])} mm/day`, title, d < 0 ? "Sea" : world.districts[d].name];
              }}
            />
            <div className="mt-3">
              <Legend kind="rain" theme={theme} max={sim.scaleMax} title="Rainfall, mm/day" />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-pressed={playing}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink"
              >
                <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
                  {playing ? <path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" /> : <path d="M4 2.5v11l9-5.5z" fill="currentColor" />}
                </svg>
                {playing ? "Pause" : "Play through the maps"}
              </button>
              <button
                type="button"
                aria-pressed={member === null}
                onClick={() => {
                  setPlaying(false);
                  setMember(null);
                }}
                className={`min-h-10 rounded-lg border px-4 py-2 text-sm font-medium ${
                  member === null ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface text-ink-2 hover:text-ink"
                }`}
              >
                Show the average
              </button>
            </div>

            <ul className="mt-4 grid grid-cols-4 gap-2 sm:gap-3" aria-label="Ensemble members">
              {Array.from({ length: SHOWN }, (_, k) => {
                const active = member === k;
                return (
                  <li key={k}>
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={`Show map ${k + 1} of ${MEMBERS}`}
                      onClick={() => {
                        setPlaying(false);
                        setMember(k);
                      }}
                      className={`block w-full rounded-lg border-2 p-1 ${active ? "border-accent bg-accent-soft" : "border-transparent hover:border-line"}`}
                    >
                      <FieldMap
                        field={sim.members[k]}
                        kind="rain"
                        max={sim.scaleMax}
                        theme={theme}
                        world={world}
                        selected={selected}
                        showDistricts={false}
                        label={`Map ${k + 1}`}
                        fadeKey={sim.id}
                        interactive={false}
                      />
                      <span className={`mt-1 block text-center text-xs tabular ${active ? "font-semibold text-ink" : "text-ink-2"}`}>
                        Map {k + 1}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-surface-2 px-3 py-2">
                <dt className="text-ink-2">Wettest cell in this map</dt>
                <dd className="text-lg font-semibold text-ink tabular">{mm(peak)} mm/day</dd>
              </div>
              <div className="rounded-lg bg-surface-2 px-3 py-2">
                <dt className="text-ink-2">Cells above {threshold} mm/day</dt>
                <dd className="text-lg font-semibold text-ink tabular">
                  {above} <span className="text-sm font-normal text-ink-2">of {N * N}</span>
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-ink-2">
              Every map has the same average inside each 100 km cell as the coarse forecast. Only the detail inside the cells differs.
            </p>
          </div>
        </div>
      </Card>
    </Section>
  );
}
