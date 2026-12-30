"use client";

import { SCENARIOS, type ScenarioId } from "@/lib/simulate";
import { setTheme, type Theme } from "@/lib/theme";
import { DISCLAIMER } from "./ui";

const LINKS = [
  { href: "#compare", label: "Compare" },
  { href: "#heavy-rain", label: "Heavy rain" },
  { href: "#districts", label: "Districts" },
  { href: "#alerts", label: "Alerts" },
  { href: "#how", label: "How it works" },
  { href: "#ensemble", label: "Ensemble" },
];

export function Mark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden>
      <rect width="28" height="28" rx="6" fill="var(--accent)" />
      <g fill="var(--accent-ink)">
        <rect x="5" y="5" width="8" height="8" rx="1" opacity="0.45" />
        <rect x="15" y="5" width="3.5" height="3.5" rx="0.6" />
        <rect x="19.5" y="5" width="3.5" height="3.5" rx="0.6" opacity="0.7" />
        <rect x="15" y="9.5" width="3.5" height="3.5" rx="0.6" opacity="0.7" />
        <rect x="19.5" y="9.5" width="3.5" height="3.5" rx="0.6" opacity="0.4" />
        <path d="M14 15.5c2.2 2.6 3.3 4.3 3.3 5.6a3.3 3.3 0 0 1-6.6 0c0-1.3 1.1-3 3.3-5.6z" />
      </g>
    </svg>
  );
}

export function ThemeToggle({ theme }: { theme: Theme }) {
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-surface-2"
    >
      {theme === "dark" ? (
        <svg viewBox="0 0 20 20" className="h-4.5 w-4.5" aria-hidden>
          <circle cx="10" cy="10" r="3.6" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M10 1.8v2.2M10 16v2.2M1.8 10H4M16 10h2.2M4.2 4.2l1.5 1.5M14.3 14.3l1.5 1.5M4.2 15.8l1.5-1.5M14.3 5.7l1.5-1.5" />
          </g>
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" className="h-4.5 w-4.5" aria-hidden>
          <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z" fill="currentColor" />
        </svg>
      )}
    </button>
  );
}

export function TopBar({
  scenario,
  onScenario,
  theme,
}: {
  scenario: ScenarioId;
  onScenario: (id: ScenarioId) => void;
  theme: Theme;
}) {
  return (
    <header className="sticky top-0 z-40">
      <div className="border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2 rounded-md font-semibold text-ink">
            <Mark />
            <span className="text-lg tracking-tight">MonsoonSR</span>
          </a>
          <nav aria-label="Sections" className="ml-4 hidden items-center gap-1 xl:flex">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} className="rounded-md px-2.5 py-1.5 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink">
                {link.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <label htmlFor="scenario-select" className="hidden text-sm text-ink-2 md:block">
              Scenario
            </label>
            <select
              id="scenario-select"
              aria-label="Scenario"
              value={scenario}
              onChange={(e) => onScenario(e.target.value as ScenarioId)}
              className="h-9 min-w-0 max-w-[11.5rem] truncate rounded-lg border border-line bg-surface px-2 text-sm text-ink sm:max-w-none"
            >
              {SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <ThemeToggle theme={theme} />
          </div>
        </div>
      </div>
      <div role="note" aria-label="Disclaimer" className="bg-banner text-banner-ink shadow-sm">
        <p className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-1.5 text-sm font-medium sm:px-6">
          <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" aria-hidden>
            <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8 7v4.2M8 4.6v.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          <span>{DISCLAIMER}</span>
        </p>
      </div>
    </header>
  );
}
