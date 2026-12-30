# MonsoonSR (concept demo)

> **Concept demo. All rainfall data on this page is simulated. No trained model is running.**

## What this is

MonsoonSR is a *proposed* AI tool that would take a coarse rainfall forecast (cells of about 100 km), sharpen it to a 25 km grid, and report the chance of heavy rain for every district with a confidence level.

This repository is a **prototype of the user interface only**:

- There is no trained model and no real data.
- Every rainfall field is generated in the browser by a scripted, seeded simulation (`lib/simulate.ts`), so every visitor sees the same result for the same scenario.
- The "Demo Region", its terrain and its 12 district names are fictional.
- The page shows no accuracy figures, benchmarks or claims of deployment, because none exist.

Do not use anything in this demo for real decisions.

Team: Tesseract, Walchand College of Engineering, Sangli.

## What the page shows

1. Hero with a scenario picker (three scripted scenarios) and a light/dark toggle
2. Coarse vs sharpened viewer (side by side or before/after slider)
3. Chance-of-heavy-rain map with a threshold slider (50 to 200 mm/day)
4. Sortable district ranking table (cards on phones)
5. Plain-language alert feed
6. "How it works" pipeline diagram (the planned design, not something built)
7. Ensemble explorer (8 of the 20 simulated maps, with a play button)

## How the simulation works

For each scenario, `lib/simulate.ts`:

1. draws a synthetic fine "ground reality" field on a 48 x 48 grid, wetter on the windward side of a fixed ridge;
2. averages every 4 x 4 block to get the 12 x 12 coarse forecast;
3. interpolates the coarse field back to 48 x 48 (bilinear);
4. builds 20 "MonsoonSR (simulated)" members from the ground-reality field plus spatially smooth noise, each rescaled so its 4 x 4 block averages equal the coarse field;
5. computes the ensemble mean, the chance of exceeding the threshold, and a High / Medium / Low confidence label from the ensemble spread, per cell and per district.

A district's "chance of heavy rain" is the share of the 20 members in which at least 4 of its cells exceed the threshold. Alert levels (Watch / Warning / Severe) are simple placeholder rules on that chance.

## Tech

Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion. Maps are drawn on HTML canvas. No backend, database, API keys, environment variables or map tiles. The page makes no network requests beyond its own assets.

## Run locally

Requires Node.js 20.9 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Other commands:

```bash
npm run build   # production build
npm run lint    # ESLint
npm test        # unit tests for the simulation (Vitest)
```

## Deploy on Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New > Project** and import the repository.
3. Keep the detected framework preset, **Next.js**, and the default build settings.
4. Add no environment variables.
5. Click **Deploy**.
