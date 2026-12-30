"use client";

import { useMemo, useState } from "react";
import { MotionConfig } from "framer-motion";
import { SCENARIOS, districtStats, exceedanceProbability, getScenario, getWorld, type ScenarioId } from "@/lib/simulate";
import { useTheme } from "@/lib/theme";
import { AlertFeed } from "./AlertFeed";
import { CompareViewer } from "./CompareViewer";
import { EnsembleExplorer } from "./EnsembleExplorer";
import { DistrictTable, HeavyRainMap } from "./HeavyRain";
import { Hero } from "./Hero";
import { Pipeline } from "./Pipeline";
import { Mark, TopBar } from "./TopBar";
import { DISCLAIMER } from "./ui";

export function Demo() {
  const theme = useTheme();
  const [scenario, setScenario] = useState<ScenarioId>("cloudburst");
  const [threshold, setThreshold] = useState(100);
  const [selected, setSelected] = useState<number | null>(null);

  const world = getWorld();
  const sim = useMemo(() => getScenario(scenario), [scenario]);
  const probability = useMemo(() => exceedanceProbability(sim.members, threshold), [sim, threshold]);
  const stats = useMemo(() => districtStats(world, sim, threshold), [world, sim, threshold]);
  const scenarioName = SCENARIOS.find((s) => s.id === scenario)?.name ?? "";

  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-ink"
      >
        Skip to content
      </a>
      <TopBar scenario={scenario} onScenario={setScenario} theme={theme} />
      <main id="main" className="mx-auto max-w-7xl px-4 sm:px-6">
        <Hero scenario={scenario} onScenario={setScenario} stats={stats} threshold={threshold} />
        <CompareViewer sim={sim} world={world} theme={theme} selected={selected} scenarioName={scenarioName} />
        <div className="grid gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
          <HeavyRainMap
            sim={sim}
            world={world}
            theme={theme}
            probability={probability}
            threshold={threshold}
            onThreshold={setThreshold}
            selected={selected}
            stats={stats}
          />
          <DistrictTable stats={stats} threshold={threshold} selected={selected} onSelect={setSelected} />
        </div>
        <AlertFeed stats={stats} threshold={threshold} selected={selected} onSelect={setSelected} />
        <Pipeline />
        <EnsembleExplorer sim={sim} world={world} theme={theme} selected={selected} threshold={threshold} />
      </main>
      <footer className="mt-10 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-8 sm:px-6 md:grid-cols-2">
          <div>
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Mark className="h-6 w-6" />
              MonsoonSR
            </div>
            <p className="mt-2 text-sm text-ink">Team Tesseract, Walchand College of Engineering, Sangli</p>
          </div>
          <div className="text-sm text-ink-2">
            <p className="font-medium text-ink">{DISCLAIMER}</p>
            <p className="mt-2">
              The Demo Region, its terrain and its district names are fictional. Do not use anything on this page for real decisions.
            </p>
          </div>
        </div>
      </footer>
    </MotionConfig>
  );
}
