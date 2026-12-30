"use client";

import { SCENARIOS, type DistrictStat, type ScenarioId } from "@/lib/simulate";
import { CountUp } from "./ui";

export function Hero({
  scenario,
  onScenario,
  stats,
  threshold,
}: {
  scenario: ScenarioId;
  onScenario: (id: ScenarioId) => void;
  stats: DistrictStat[];
  threshold: number;
}) {
  const alerted = stats.filter((s) => s.alert === "Severe" || s.alert === "Warning").length;
  const highest = stats.reduce((a, b) => (b.chance > a.chance || (b.chance === a.chance && b.expected > a.expected) ? b : a));
  const wettest = stats.reduce((a, b) => (b.expected > a.expected ? b : a));

  return (
    <section id="top" aria-labelledby="hero-title" className="scroll-mt-36 pt-10 pb-6 sm:pt-16">
      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink-2">
            <span className="h-2 w-2 rounded-full bg-leaf" aria-hidden />
            Proposed tool · interface concept
          </p>
          <h1 id="hero-title" className="mt-4 text-4xl font-semibold tracking-tight text-ink sm:text-6xl">
            MonsoonSR
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-2 sm:text-xl">
            Sharpens a coarse 100 km rainfall forecast to a 25 km grid and reports the chance of heavy rain for every district, with a
            confidence level.
          </p>
          <p className="mt-3 max-w-xl text-sm text-ink-2">
            Intended for district disaster management cells, farmers, reservoir operators and city authorities. The region, its 12
            districts and every number below are invented for this demo.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-ink">Pick a scenario</h2>
          <div role="group" aria-label="Scenario" className="mt-2 grid gap-2">
            {SCENARIOS.map((s) => {
              const active = s.id === scenario;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onScenario(s.id)}
                  className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                    active ? "border-accent bg-accent-soft" : "border-line bg-surface hover:bg-surface-2"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                      active ? "border-accent" : "border-ink-2"
                    }`}
                  >
                    {active ? <span className="h-2 w-2 rounded-full bg-accent" /> : null}
                  </span>
                  <span>
                    <span className="block font-semibold text-ink">{s.name}</span>
                    <span className="block text-sm text-ink-2">{s.blurb}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <dl className="mt-8 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <dt className="text-sm text-ink-2">Districts at Warning or Severe</dt>
          <dd className="mt-1 text-3xl font-semibold text-ink">
            <CountUp value={alerted} /> <span className="text-base font-normal text-ink-2">of {stats.length}</span>
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <dt className="text-sm text-ink-2">Highest district chance of more than {threshold} mm</dt>
          <dd className="mt-1 text-3xl font-semibold text-ink">
            <CountUp value={Math.round(highest.chance * 100)} />% <span className="text-base font-normal text-ink-2">{highest.chance > 0 ? highest.name : ""}</span>
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <dt className="text-sm text-ink-2">Wettest district, expected rain</dt>
          <dd className="mt-1 text-3xl font-semibold text-ink">
            <CountUp value={Math.round(wettest.expected)} /> <span className="text-base font-normal text-ink-2">mm/day · {wettest.name}</span>
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-ink-2">Simulated values for the selected scenario. They change with the scenario and the heavy-rain threshold.</p>
    </section>
  );
}
