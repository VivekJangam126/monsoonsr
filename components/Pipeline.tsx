"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Section } from "./ui";

const STAGES = [
  {
    name: "Inputs",
    items: [
      ["Coarse forecast", "One rainfall value per 100 km cell"],
      ["Terrain", "Ridge height and distance from the coast"],
      ["Season", "Time of year and monsoon phase"],
    ],
  },
  {
    name: "Engine",
    items: [
      ["Super-resolution network", "Adds 25 km detail to the coarse forecast"],
      ["Ensemble of plausible maps", "Many sharpened maps, not one"],
      ["Consistency check", "Each map must average back to the coarse forecast"],
    ],
  },
  {
    name: "Outputs",
    items: [
      ["25 km map", "Expected rainfall per cell"],
      ["Chance of heavy rain", "Per cell and per district"],
      ["Confidence", "High, Medium or Low, from how much the maps agree"],
    ],
  },
  {
    name: "Delivery",
    items: [
      ["Dashboard", "Maps and district ranking, like this page"],
      ["Alerts", "Plain-language messages for each district"],
    ],
  },
];

export function Pipeline() {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!inView || reduceMotion) return;
    const timer = window.setInterval(() => setActive((a) => (a + 1) % STAGES.length), 1800);
    return () => window.clearInterval(timer);
  }, [inView, reduceMotion]);

  return (
    <Section
      id="how"
      title="How it works"
      intro="The planned pipeline, from the coarse forecast to an alert on someone's phone."
    >
      <p className="mb-5 rounded-lg border border-line bg-surface-2 px-4 py-3 text-sm font-medium text-ink">
        The model shown here is planned, not built. This page illustrates what it would display.
      </p>
      <ol ref={ref} className="flex flex-col items-stretch lg:flex-row">
        {STAGES.map((stage, index) => {
          const lit = !reduceMotion && active === index;
          return (
            <Fragment key={stage.name}>
              <motion.li
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.4, delay: index * 0.12 }}
                className={`flex-1 rounded-xl border-2 bg-surface p-4 transition-colors duration-500 ${lit ? "border-accent" : "border-line"}`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-500 ${
                      lit ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink-2"
                    }`}
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                  <h3 className="text-lg font-semibold text-ink">{stage.name}</h3>
                  {stage.name === "Engine" ? (
                    <span className="ml-auto rounded-full border border-line px-2 py-0.5 text-xs font-medium text-ink-2">Planned</span>
                  ) : null}
                </div>
                <ul className="mt-3 space-y-2">
                  {stage.items.map(([title, detail]) => (
                    <li key={title} className="rounded-lg bg-surface-2 px-3 py-2">
                      <div className="text-sm font-semibold text-ink">{title}</div>
                      <div className="text-sm text-ink-2">{detail}</div>
                    </li>
                  ))}
                </ul>
              </motion.li>
              {index < STAGES.length - 1 ? (
                <li aria-hidden className="flow h-10 w-full shrink-0 lg:h-auto lg:w-12">
                  <span className="flow-dot" style={{ animationDelay: `${index * 0.3}s` }} />
                  <span className="flow-dot" style={{ animationDelay: `${index * 0.3 + 0.6}s` }} />
                  <span className="flow-dot" style={{ animationDelay: `${index * 0.3 + 1.2}s` }} />
                </li>
              ) : null}
            </Fragment>
          );
        })}
      </ol>
      <p className="mt-4 max-w-3xl text-sm text-ink-2">
        In this demo a short script stands in for the engine. It draws a synthetic rainfall field, averages it to 100 km cells, and
        builds 20 varied copies that all average back to those cells. No network has been trained.
      </p>
    </Section>
  );
}
