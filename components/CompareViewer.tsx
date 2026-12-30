"use client";

import { useRef, useState } from "react";
import { N, type ScenarioResult, type World } from "@/lib/simulate";
import type { Theme } from "@/lib/theme";
import { FieldMap } from "./FieldMap";
import { Card, Legend, MapKey, Section, Segmented, SIMULATED_LABEL, mm } from "./ui";

type RightMode = "interp" | "sr";
type Layout = "side" | "slider";

const COARSE_LABEL = "Coarse forecast (100 km cells)";

export function CompareViewer({
  sim,
  world,
  theme,
  selected,
  scenarioName,
}: {
  sim: ScenarioResult;
  world: World;
  theme: Theme;
  selected: number | null;
  scenarioName: string;
}) {
  const [mode, setMode] = useState<RightMode>("sr");
  const [layout, setLayout] = useState<Layout>("side");
  const [hover, setHover] = useState<number | null>(null);
  const [split, setSplit] = useState(50);
  const sliderWrap = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const rightField = mode === "sr" ? sim.mean : sim.interp;
  const rightLabel = mode === "sr" ? SIMULATED_LABEL : "Simple interpolation";
  const place = (cell: number) => {
    const d = world.districtOf[cell];
    return `${d < 0 ? "Sea" : world.districts[d].name} · column ${(cell % N) + 1}, row ${Math.floor(cell / N) + 1}`;
  };
  const coarseTip = (cell: number) => [`${mm(sim.coarseOnFine[cell])} mm/day`, "Coarse forecast", place(cell)];
  const rightTip = (cell: number) => [
    `${mm(rightField[cell])} mm/day`,
    mode === "sr" ? `${SIMULATED_LABEL}, ensemble mean` : rightLabel,
    place(cell),
  ];
  const bothTip = (cell: number) => [
    `${mm(sim.coarseOnFine[cell])} → ${mm(rightField[cell])} mm/day`,
    `Coarse forecast → ${rightLabel}`,
    place(cell),
  ];

  let coarsePeak = 0;
  let rightPeak = 0;
  for (let i = 0; i < N * N; i++) {
    coarsePeak = Math.max(coarsePeak, sim.coarseOnFine[i]);
    rightPeak = Math.max(rightPeak, rightField[i]);
  }
  const coarseSummary = `${scenarioName}. Coarse forecast on a 12 by 12 grid. The wettest 100 km cell has ${mm(coarsePeak)} millimetres per day. All values are simulated.`;
  const rightSummary = `${scenarioName}. ${rightLabel} on a 48 by 48 grid. The wettest 25 km cell has ${mm(rightPeak)} millimetres per day. All values are simulated.`;

  const moveSplit = (clientX: number) => {
    const rect = sliderWrap.current?.getBoundingClientRect();
    if (!rect) return;
    setSplit(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  };

  return (
    <Section
      id="compare"
      title="Coarse vs sharpened"
      intro="The same forecast at two levels of detail. The coarse map has one value per 100 km cell. The sharpened map has one value per 25 km cell, with the same average inside every 100 km cell."
    >
      <Card>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink-2">Sharpened map</span>
            <Segmented
              label="Sharpened map source"
              value={mode}
              onChange={setMode}
              options={[
                { value: "interp", label: "Simple interpolation" },
                { value: "sr", label: "MonsoonSR (simulated)" },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink-2">View</span>
            <Segmented
              label="Comparison layout"
              value={layout}
              onChange={setLayout}
              options={[
                { value: "side", label: "Side by side" },
                { value: "slider", label: "Before / after slider" },
              ]}
            />
          </div>
        </div>

        {layout === "side" ? (
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <figure>
              <figcaption className="mb-2 text-sm font-semibold text-ink">{COARSE_LABEL}</figcaption>
              <FieldMap
                field={sim.coarseOnFine}
                kind="rain"
                max={sim.scaleMax}
                theme={theme}
                world={world}
                selected={selected}
                showDistricts={false}
                blockGrid
                label={COARSE_LABEL}
                summary={coarseSummary}
                tooltip={coarseTip}
                fadeKey={sim.id}
                hover={hover}
                onHover={setHover}
              />
            </figure>
            <figure>
              <figcaption className="mb-2 text-sm font-semibold text-ink">
                {rightLabel} <span className="font-normal text-ink-2">· 25 km cells</span>
              </figcaption>
              <FieldMap
                field={rightField}
                kind="rain"
                max={sim.scaleMax}
                theme={theme}
                world={world}
                selected={selected}
                showDistricts={false}
                label={rightLabel}
                summary={rightSummary}
                tooltip={rightTip}
                fadeKey={`${sim.id}:${mode}`}
                hover={hover}
                onHover={setHover}
              />
            </figure>
          </div>
        ) : (
          <div className="mx-auto mt-5 max-w-2xl">
            <div className="mb-2 flex justify-between gap-4 text-sm font-semibold text-ink">
              <span>← {COARSE_LABEL}</span>
              <span className="text-right">{rightLabel} →</span>
            </div>
            <div ref={sliderWrap} className="relative">
              <FieldMap
                field={rightField}
                kind="rain"
                max={sim.scaleMax}
                theme={theme}
                world={world}
                selected={selected}
                showDistricts={false}
                label={`Before and after comparison: coarse forecast on the left, ${rightLabel} on the right`}
                summary={`${coarseSummary} ${rightSummary}`}
                tooltip={bothTip}
                fadeKey={`${sim.id}:${mode}`}
              />
              <div className="pointer-events-none absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
                <FieldMap
                  field={sim.coarseOnFine}
                  kind="rain"
                  max={sim.scaleMax}
                  theme={theme}
                  world={world}
                  selected={selected}
                  showDistricts={false}
                  blockGrid
                  label={COARSE_LABEL}
                  fadeKey={sim.id}
                  interactive={false}
                />
              </div>
              <div
                role="slider"
                tabIndex={0}
                aria-label="Divider between coarse forecast and sharpened map"
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(split)}
                aria-valuetext={`${Math.round(split)}% of the map shows the coarse forecast`}
                className="absolute top-0 bottom-0 z-20 -ml-5 flex w-10 cursor-ew-resize touch-none justify-center rounded-md"
                style={{ left: `${split}%` }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragging.current = true;
                }}
                onPointerMove={(e) => {
                  if (dragging.current) moveSplit(e.clientX);
                }}
                onPointerUp={() => {
                  dragging.current = false;
                }}
                onPointerCancel={() => {
                  dragging.current = false;
                }}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 10 : 2;
                  if (e.key === "ArrowLeft") setSplit((v) => Math.max(0, v - step));
                  else if (e.key === "ArrowRight") setSplit((v) => Math.min(100, v + step));
                  else if (e.key === "Home") setSplit(0);
                  else if (e.key === "End") setSplit(100);
                  else return;
                  e.preventDefault();
                }}
              >
                <span className="h-full w-0.5 bg-ink shadow-[0_0_0_1px_var(--surface)]" aria-hidden />
                <span
                  aria-hidden
                  className="absolute top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-surface text-ink shadow-md"
                >
                  <svg viewBox="0 0 16 16" className="h-4 w-4">
                    <path d="M5.5 4 2 8l3.5 4M10.5 4 14 8l-3.5 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </div>
            </div>
            <p className="mt-2 text-xs text-ink-2">Drag the handle, or focus it and use the left and right arrow keys.</p>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <Legend kind="rain" theme={theme} max={sim.scaleMax} title="Rainfall, mm/day (same scale on both maps)" />
          <MapKey />
        </div>
        <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink-2">
          {mode === "sr" ? (
            <>
              <strong className="font-semibold text-ink">{SIMULATED_LABEL}.</strong> This map is the average of 20 scripted fields. The
              script starts from a synthetic &ldquo;ground reality&rdquo; field and adds smooth random variation. It is not a model
              prediction.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">Simple interpolation.</strong> The coarse values are blended smoothly between
              cell centres (bilinear). It adds no new detail, so small intense cores stay blurred.
            </>
          )}
        </p>
      </Card>
    </Section>
  );
}
