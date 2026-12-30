import type { Theme } from "./theme";

type Stop = [number, string];

/** Rainfall: one hue (blue). Near zero recedes toward the map surface in both themes. */
export const RAIN_STOPS: Record<Theme, Stop[]> = {
  light: [
    [0, "#f1f6fc"],
    [0.15, "#cce3fd"],
    [0.35, "#84b9f3"],
    [0.55, "#338ced"],
    [0.78, "#1757ac"],
    [1, "#0a2a5c"],
  ],
  dark: [
    [0, "#101c2f"],
    [0.2, "#143a70"],
    [0.45, "#1f68c4"],
    [0.7, "#5ea6f2"],
    [0.88, "#a9d2fb"],
    [1, "#eaf5ff"],
  ],
};

/** Probability: yellow to red, with lightness changing steadily so it also reads without hue. */
export const PROB_STOPS: Record<Theme, Stop[]> = {
  light: [
    [0, "#fff6bf"],
    [0.35, "#fdc04a"],
    [0.68, "#ee742c"],
    [1, "#a80f1d"],
  ],
  dark: [
    [0, "#3b3211"],
    [0.35, "#8f7114"],
    [0.68, "#d27a1c"],
    [1, "#ff938a"],
  ],
};

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildLut(stops: Stop[]): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, c0] = stops[k];
    const [t1, c1] = stops[k + 1];
    const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    const a = hexToRgb(c0);
    const b = hexToRgb(c1);
    for (let ch = 0; ch < 3; ch++) lut[i * 3 + ch] = a[ch] + (b[ch] - a[ch]) * f;
  }
  return lut;
}

const lutCache = new Map<string, Uint8ClampedArray>();

export function getLut(kind: "rain" | "prob", theme: Theme): Uint8ClampedArray {
  const key = `${kind}:${theme}`;
  let lut = lutCache.get(key);
  if (!lut) {
    lut = buildLut(kind === "rain" ? RAIN_STOPS[theme] : PROB_STOPS[theme]);
    lutCache.set(key, lut);
  }
  return lut;
}

export function gradientCss(kind: "rain" | "prob", theme: Theme): string {
  const stops = kind === "rain" ? RAIN_STOPS[theme] : PROB_STOPS[theme];
  return `linear-gradient(to right, ${stops.map(([t, c]) => `${c} ${t * 100}%`).join(", ")})`;
}

export const MAP_COLORS: Record<
  Theme,
  { land: [number, number, number]; sea: [number, number, number]; dim: [number, number, number]; ink: string; halo: string }
> = {
  light: { land: [238, 243, 249], sea: [221, 232, 245], dim: [244, 247, 251], ink: "11, 31, 58", halo: "255, 255, 255" },
  dark: { land: [20, 33, 52], sea: [12, 22, 38], dim: [7, 17, 30], ink: "232, 240, 250", halo: "7, 17, 30" },
};
