"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { AlertLevel, DistrictStat } from "@/lib/simulate";
import { AlertIcon, Section, mm, pct } from "./ui";

const CARD_STYLE: Record<Exclude<AlertLevel, "None">, { block: string; card: string }> = {
  Severe: { block: "bg-severe-bg text-severe", card: "border-severe-bg" },
  Warning: { block: "bg-warning-bg text-warning", card: "border-warning-bg" },
  Watch: { block: "bg-watch-bg text-watch", card: "border-watch border-dashed" },
};

export function AlertFeed({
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
  const alerts = stats
    .filter((s) => s.alert !== "None")
    .sort((a, b) => b.chance - a.chance || b.expected - a.expected)
    .slice(0, 6);

  return (
    <Section
      id="alerts"
      title="Alert feed"
      intro="Plain-language messages built from the district table, most serious first. This is how an alert could read; nothing here is a real warning."
    >
      {alerts.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-5 text-ink-2">
          No district reaches Watch level for more than {threshold} mm/day in this scenario. Lower the threshold to see alerts.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false} mode="popLayout">
            {alerts.map((alert) => {
              const level = alert.alert as Exclude<AlertLevel, "None">;
              const style = CARD_STYLE[level];
              const active = alert.id === selected;
              return (
                <motion.li
                  key={alert.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelect(active ? null : alert.id)}
                    className={`flex h-full w-full overflow-hidden rounded-xl border-2 bg-surface text-left shadow-sm ${style.card} ${
                      active ? "ring-2 ring-accent ring-offset-2 ring-offset-bg" : ""
                    }`}
                  >
                    <span className={`flex w-14 shrink-0 items-center justify-center ${style.block}`}>
                      <AlertIcon level={level} className="h-6 w-6" />
                    </span>
                    <span className="px-4 py-3">
                      <span className="block text-base leading-6 text-ink">
                        <strong className="font-semibold">{level}:</strong> {pct(alert.chance)} chance of more than {threshold} mm in{" "}
                        {alert.name} tomorrow. Confidence: {alert.confidence}.
                      </span>
                      <span className="mt-1 block text-sm text-ink-2">
                        Expected district average {mm(alert.expected)} mm/day. Simulated example.
                      </span>
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </Section>
  );
}
