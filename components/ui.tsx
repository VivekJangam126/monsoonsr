"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { gradientCss } from "@/lib/colors";
import type { AlertLevel, Confidence } from "@/lib/simulate";
import type { Theme } from "@/lib/theme";

export const SIMULATED_LABEL = "MonsoonSR (simulated output)";
export const DISCLAIMER = "Concept demo. All rainfall data on this page is simulated. No trained model is running.";

export function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-36 py-10 sm:py-14">
      <h2 id={`${id}-title`} className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        {title}
      </h2>
      {intro ? <p className="mt-2 max-w-3xl text-base text-ink-2">{intro}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-surface p-4 shadow-sm sm:p-5 ${className}`}>{children}</div>;
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg border border-line bg-surface-2 p-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`min-h-9 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              active ? "bg-accent text-accent-ink shadow-sm" : "text-ink-2 hover:bg-surface hover:text-ink"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Number that counts up to its value. Shows the final value at once when motion is reduced. */
export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const reduceMotion = useReducedMotion();
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const from = previous.current;
    previous.current = value;
    if (reduceMotion || from === value) {
      node.textContent = value.toFixed(decimals);
      return;
    }
    node.textContent = from.toFixed(decimals);
    const controls = animate(from, value, {
      duration: 0.5,
      ease: "easeOut",
      onUpdate: (v) => {
        node.textContent = v.toFixed(decimals);
      },
    });
    return () => controls.stop();
  }, [value, decimals, reduceMotion]);
  return (
    <span ref={ref} className="tabular">
      {value.toFixed(decimals)}
    </span>
  );
}

export function Legend({
  kind,
  theme,
  max,
  title,
}: {
  kind: "rain" | "prob";
  theme: Theme;
  max?: number;
  title: string;
}) {
  const ticks = kind === "rain" ? [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(t * (max ?? 1))) : [0, 25, 50, 75, 100];
  return (
    <div className="w-full max-w-md">
      <div className="mb-1 text-xs font-medium text-ink-2">{title}</div>
      <div className="h-3 rounded-sm border border-line" style={{ background: gradientCss(kind, theme) }} aria-hidden />
      <div className="mt-1 flex justify-between text-xs text-ink-2 tabular" aria-hidden>
        {ticks.map((tick, k) => (
          <span key={k}>
            {tick}
            {kind === "prob" ? "%" : k === ticks.length - 1 ? "+" : ""}
          </span>
        ))}
      </div>
      <p className="sr-only">
        {kind === "rain"
          ? `Colour scale from 0 to ${max} millimetres per day or more. Darker or brighter blue means more rain.`
          : "Colour scale from 0 to 100 percent, pale yellow to red. Areas with no chance are left blank."}
      </p>
    </div>
  );
}

export function MapKey() {
  return (
    <p className="text-xs text-ink-2">
      Thick line: coastline (sea to the west). Thin lines: district borders. Soft shading: the mountain ridge.
    </p>
  );
}

const ALERT_STYLE: Record<AlertLevel, string> = {
  Severe: "bg-severe-bg text-severe border-severe-bg",
  Warning: "bg-warning-bg text-warning border-warning-bg",
  Watch: "bg-watch-bg text-watch border-watch border-dashed",
  None: "bg-transparent text-ink-2 border-line",
};

export function AlertIcon({ level, className = "h-4 w-4" }: { level: AlertLevel; className?: string }) {
  if (level === "Severe") {
    return (
      <svg viewBox="0 0 16 16" className={className} aria-hidden>
        <path d="M5 1h6l4 4v6l-4 4H5l-4-4V5z" fill="currentColor" />
        <path d="M8 4.2v4.6M8 11.2v.6" stroke="var(--severe-bg)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (level === "Warning") {
    return (
      <svg viewBox="0 0 16 16" className={className} aria-hidden>
        <path d="M8 1.5 15 14H1z" fill="currentColor" />
        <path d="M8 6v4M8 11.8v.4" stroke="var(--warning-bg)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (level === "Watch") {
    return (
      <svg viewBox="0 0 16 16" className={className} aria-hidden>
        <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="8" cy="8" r="2.2" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden>
      <path d="M4 8h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function AlertBadge({ level }: { level: AlertLevel }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ALERT_STYLE[level]}`}>
      <AlertIcon level={level} className="h-3.5 w-3.5" />
      {level === "None" ? "No alert" : level}
    </span>
  );
}

/** Confidence as a word plus filled bars, so it never depends on colour. */
export function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  const filled = confidence === "High" ? 3 : confidence === "Medium" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-ink">
      <span className="inline-flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3].map((bar) => (
          <span
            key={bar}
            className={`w-1 rounded-sm ${bar <= filled ? "bg-ink" : "bg-line"}`}
            style={{ height: `${4 + bar * 3}px` }}
          />
        ))}
      </span>
      {confidence}
    </span>
  );
}

export function mm(value: number): string {
  return value < 10 ? value.toFixed(1) : Math.round(value).toString();
}

export function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}
