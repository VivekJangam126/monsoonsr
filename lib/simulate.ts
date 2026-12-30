/**
 * MonsoonSR concept demo: scripted rainfall simulation.
 *
 * Nothing in this file is a trained model or real data. Every field is
 * generated from a seeded random generator, so the same seed always gives
 * the same result. All functions are pure.
 */

/** Fine grid size (cells of 25 km). */
export const N = 48;
/** Coarse grid size (cells of 100 km). */
export const C = 12;
/** Fine cells per coarse cell along one side. */
export const B = 4;
/** Number of ensemble members. */
export const MEMBERS = 20;
/** Seed used by the app. */
export const DEFAULT_SEED = 2026;
/** A district counts as hit when at least this many 25 km cells exceed the threshold. */
export const MIN_CELLS_FOR_DISTRICT_HIT = 4;

export type ScenarioId = "cloudburst" | "stalled" | "widespread";

export interface ScenarioInfo {
  id: ScenarioId;
  name: string;
  blurb: string;
}

export const SCENARIOS: ScenarioInfo[] = [
  {
    id: "cloudburst",
    name: "Coastal cloudburst",
    blurb: "A few small, very intense cores near the coast.",
  },
  {
    id: "stalled",
    name: "Stalled rain band over the hills",
    blurb: "A long band of heavy rain parked on the windward slope.",
  },
  {
    id: "widespread",
    name: "Widespread moderate rain",
    blurb: "Steady rain almost everywhere, few extremes.",
  },
];

export type Confidence = "High" | "Medium" | "Low";
export type AlertLevel = "Severe" | "Warning" | "Watch" | "None";

export interface District {
  id: number;
  name: string;
  cells: number[];
  /** Centre of the district in cell units. */
  cx: number;
  cy: number;
}

export interface World {
  /** Elevation 0..1 per fine cell. */
  elevation: Float32Array;
  /** 1 where the cell is sea. */
  sea: Uint8Array;
  /** District id per fine cell, -1 over the sea. */
  districtOf: Int16Array;
  districts: District[];
  /** Line segments [x1, y1, x2, y2, ...] in cell units. */
  districtBorders: number[];
  coastline: number[];
}

export interface ScenarioResult {
  id: ScenarioId;
  seed: number;
  /** Synthetic "ground reality" field, mm/day, N x N. */
  truth: Float32Array;
  /** Coarse forecast, mm/day, C x C. */
  coarse: Float32Array;
  /** Coarse forecast repeated on the fine grid (blocks), N x N. */
  coarseOnFine: Float32Array;
  /** Bilinear interpolation of the coarse field, N x N. */
  interp: Float32Array;
  /** Simulated ensemble, MEMBERS fields of N x N. */
  members: Float32Array[];
  /** Ensemble mean per cell. */
  mean: Float32Array;
  /** Ensemble standard deviation per cell. */
  spread: Float32Array;
  /** Confidence per cell: 0 = High, 1 = Medium, 2 = Low. */
  cellConfidence: Uint8Array;
  /** Upper end of the shared colour scale, mm/day. */
  scaleMax: number;
}

export interface DistrictStat {
  id: number;
  name: string;
  /** District average of the ensemble mean, mm/day. */
  expected: number;
  /** Share of ensemble members with heavy rain in the district, 0..1. */
  chance: number;
  /** Average relative spread of the ensemble over the district. */
  relativeSpread: number;
  confidence: Confidence;
  alert: AlertLevel;
}

/* ------------------------------------------------------------------ */
/* Random numbers                                                      */
/* ------------------------------------------------------------------ */

/** Small seeded generator (mulberry32). Returns numbers in [0, 1). */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number): number {
  const u = Math.max(rng(), 1e-12);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function boxBlur(src: Float32Array, radius: number): Float32Array {
  const tmp = new Float32Array(N * N);
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let sum = 0;
      let count = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = x + k;
        if (xx < 0 || xx >= N) continue;
        sum += src[y * N + xx];
        count++;
      }
      tmp[y * N + x] = sum / count;
    }
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let sum = 0;
      let count = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = y + k;
        if (yy < 0 || yy >= N) continue;
        sum += tmp[yy * N + x];
        count++;
      }
      out[y * N + x] = sum / count;
    }
  }
  return out;
}

/** Spatially smooth noise on the fine grid with mean 0 and standard deviation 1. */
export function smoothNoise(rng: () => number, radius: number): Float32Array {
  let field: Float32Array = new Float32Array(N * N);
  for (let i = 0; i < field.length; i++) field[i] = gaussian(rng);
  for (let pass = 0; pass < 3; pass++) field = boxBlur(field, radius);
  let mean = 0;
  for (let i = 0; i < field.length; i++) mean += field[i];
  mean /= field.length;
  let variance = 0;
  for (let i = 0; i < field.length; i++) variance += (field[i] - mean) ** 2;
  const sd = Math.sqrt(variance / field.length) || 1;
  for (let i = 0; i < field.length; i++) field[i] = (field[i] - mean) / sd;
  return field;
}

/* ------------------------------------------------------------------ */
/* Fixed synthetic terrain and districts                               */
/* ------------------------------------------------------------------ */

/** Invented names. They do not refer to real places. */
const DISTRICT_NAMES = [
  "Aravel",
  "Brindol",
  "Chimbora",
  "Dhovari",
  "Elvani",
  "Farsoli",
  "Gorvani",
  "Harivat",
  "Ishkara",
  "Jorvel",
  "Kemsar",
  "Lomveda",
];

/** Column where the sea ends, for a given row (cell units). */
export function coastX(y: number): number {
  return 4.6 + 1.6 * Math.sin(y * 0.21 + 0.6) + 0.9 * Math.sin(y * 0.53 + 2.0);
}

/** Column of the ridge crest, for a given row (cell units). */
export function ridgeX(y: number): number {
  return 14.5 + 2.0 * Math.sin(y * 0.16 + 1.1) + 1.0 * Math.sin(y * 0.41);
}

/** Rain multiplier from terrain: wetter on the windward (west) slope, drier behind the ridge. */
function windwardFactor(x: number, y: number): number {
  const d = x + 0.5 - ridgeX(y + 0.5);
  if (d < 0) return 1 + 0.9 * Math.exp(-((d / 4) ** 2));
  const shadow = 0.5 + 0.5 * Math.exp(-((d / 3) ** 2));
  return 1.9 * shadow * Math.exp(-((d / 2.2) ** 2)) + (1 - Math.exp(-((d / 2.2) ** 2))) * (0.55 + 0.25 * (1 - Math.exp(-d / 14)));
}

let cachedWorld: World | null = null;

/** The fixed Demo Region: terrain, coastline and 12 fictional districts. */
export function getWorld(): World {
  if (cachedWorld) return cachedWorld;
  cachedWorld = buildWorld();
  return cachedWorld;
}

export function buildWorld(): World {
  const rng = createRng(77);
  const bumps = smoothNoise(rng, 2);
  const elevation = new Float32Array(N * N);
  const sea = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (x + 0.5 < coastX(y + 0.5)) {
        sea[i] = 1;
        continue;
      }
      const d = x + 0.5 - ridgeX(y + 0.5);
      const width = d < 0 ? 2.6 : 4.5;
      const ridge = Math.exp(-((d / width) ** 2));
      const plateau = d > 0 ? 0.22 * (1 - Math.exp(-d / 4)) : 0;
      elevation[i] = Math.min(1, Math.max(0.02, 0.75 * ridge + plateau + 0.05 * bumps[i]));
    }
  }

  // District seed points on a jittered 3 x 4 layout over the land.
  const seeds: { x: number; y: number }[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const yy = (row + 0.5) * (N / 4) + (rng() - 0.5) * 8;
      const left = coastX(yy);
      const xx = left + ((col + 0.5) * (N - left)) / 3 + (rng() - 0.5) * 8;
      seeds.push({ x: xx, y: yy });
    }
  }
  const districtOf = new Int16Array(N * N).fill(-1);
  const districts: District[] = DISTRICT_NAMES.map((name, id) => ({ id, name, cells: [], cx: 0, cy: 0 }));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (sea[i]) continue;
      let best = 0;
      let bestDist = Infinity;
      for (let s = 0; s < seeds.length; s++) {
        const dx = x + 0.5 - seeds[s].x;
        const dy = y + 0.5 - seeds[s].y;
        const dist = dx * dx * 1.15 + dy * dy + 16 * bumps[i];
        if (dist < bestDist) {
          bestDist = dist;
          best = s;
        }
      }
      districtOf[i] = best;
      districts[best].cells.push(i);
    }
  }
  for (const d of districts) {
    let sx = 0;
    let sy = 0;
    for (const i of d.cells) {
      sx += (i % N) + 0.5;
      sy += Math.floor(i / N) + 0.5;
    }
    d.cx = sx / Math.max(1, d.cells.length);
    d.cy = sy / Math.max(1, d.cells.length);
  }

  const districtBorders: number[] = [];
  const coastline: number[] = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const a = districtOf[y * N + x];
      if (x + 1 < N) {
        const b = districtOf[y * N + x + 1];
        if (a !== b) (a < 0 || b < 0 ? coastline : districtBorders).push(x + 1, y, x + 1, y + 1);
      }
      if (y + 1 < N) {
        const b = districtOf[(y + 1) * N + x];
        if (a !== b) (a < 0 || b < 0 ? coastline : districtBorders).push(x, y + 1, x + 1, y + 1);
      }
    }
  }

  return { elevation, sea, districtOf, districts, districtBorders, coastline };
}

/** Edges around one district, as [x1, y1, x2, y2, ...] in cell units. */
export function districtOutline(world: World, id: number): number[] {
  const out: number[] = [];
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? -2 : world.districtOf[y * N + x]);
  for (const i of world.districts[id].cells) {
    const x = i % N;
    const y = Math.floor(i / N);
    if (at(x - 1, y) !== id) out.push(x, y, x, y + 1);
    if (at(x + 1, y) !== id) out.push(x + 1, y, x + 1, y + 1);
    if (at(x, y - 1) !== id) out.push(x, y, x + 1, y);
    if (at(x, y + 1) !== id) out.push(x, y + 1, x + 1, y + 1);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Grid operations                                                     */
/* ------------------------------------------------------------------ */

/** Average of every 4 x 4 block: N x N -> C x C. */
export function blockAverage(fine: Float32Array): Float32Array {
  const coarse = new Float32Array(C * C);
  for (let cy = 0; cy < C; cy++) {
    for (let cx = 0; cx < C; cx++) {
      let sum = 0;
      for (let dy = 0; dy < B; dy++) {
        for (let dx = 0; dx < B; dx++) sum += fine[(cy * B + dy) * N + cx * B + dx];
      }
      coarse[cy * C + cx] = sum / (B * B);
    }
  }
  return coarse;
}

/** Repeat each coarse cell over its 4 x 4 block: C x C -> N x N. */
export function repeatCoarse(coarse: Float32Array): Float32Array {
  const fine = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) fine[y * N + x] = coarse[Math.floor(y / B) * C + Math.floor(x / B)];
  }
  return fine;
}

/** Bilinear interpolation of the coarse field onto the fine grid. */
export function bilinear(coarse: Float32Array): Float32Array {
  const fine = new Float32Array(N * N);
  const clamp = (v: number) => Math.min(C - 1, Math.max(0, v));
  for (let y = 0; y < N; y++) {
    const gy = (y + 0.5) / B - 0.5;
    const y0 = Math.floor(gy);
    const ty = gy - y0;
    for (let x = 0; x < N; x++) {
      const gx = (x + 0.5) / B - 0.5;
      const x0 = Math.floor(gx);
      const tx = gx - x0;
      const a = coarse[clamp(y0) * C + clamp(x0)];
      const b = coarse[clamp(y0) * C + clamp(x0 + 1)];
      const c = coarse[clamp(y0 + 1) * C + clamp(x0)];
      const d = coarse[clamp(y0 + 1) * C + clamp(x0 + 1)];
      fine[y * N + x] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    }
  }
  return fine;
}

/**
 * Rescale a fine field so that every 4 x 4 block average equals the coarse value.
 * A few smooth passes come first so the correction does not leave visible
 * block edges; the last pass is exact.
 */
export function matchBlockAverages(fine: Float32Array, coarse: Float32Array): Float32Array {
  let out: Float32Array = Float32Array.from(fine);
  const ratio = new Float32Array(C * C);
  for (let pass = 0; pass < 6; pass++) {
    const current = blockAverage(out);
    for (let c = 0; c < C * C; c++) ratio[c] = current[c] > 1e-9 ? coarse[c] / current[c] : 1;
    const smooth = bilinear(ratio);
    const next = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) next[i] = out[i] * Math.max(0, smooth[i]);
    out = next;
  }
  const current = blockAverage(out);
  const exact = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const c = Math.floor(y / B) * C + Math.floor(x / B);
      exact[y * N + x] = current[c] > 1e-9 ? (out[y * N + x] * coarse[c]) / current[c] : coarse[c];
    }
  }
  return exact;
}

/* ------------------------------------------------------------------ */
/* Scenarios                                                           */
/* ------------------------------------------------------------------ */

interface Core {
  cx: number;
  cy: number;
  sx: number;
  sy: number;
  peak: number;
}

const SCENARIO_INDEX: Record<ScenarioId, number> = { cloudburst: 1, stalled: 2, widespread: 3 };

/** The synthetic "ground reality" rainfall field for a scenario, mm/day. */
export function groundReality(id: ScenarioId, seed: number): Float32Array {
  const rng = createRng(seed * 31 + SCENARIO_INDEX[id] * 1009);
  const between = (lo: number, hi: number) => lo + (hi - lo) * rng();
  const broad = smoothNoise(rng, 5);
  const texture = smoothNoise(rng, 1);
  const cores: Core[] = [];
  let background = 0;
  let terrainPower = 0;
  let band: ((x: number, y: number) => number) | null = null;

  if (id === "cloudburst") {
    background = 12;
    terrainPower = 0.6;
    for (let k = 0; k < 3; k++) {
      const cy = between(5 + k * 14, 13 + k * 14);
      cores.push({
        cx: coastX(cy) + between(2, 5.5),
        cy,
        sx: between(1.5, 2.6),
        sy: between(1.5, 2.6),
        peak: [225, 82, 150][k] * between(0.92, 1.08),
      });
    }
    const cy = between(14, 34);
    cores.push({ cx: ridgeX(cy) + between(7, 14), cy, sx: between(2, 3), sy: between(2, 3), peak: between(125, 140) });
  } else if (id === "stalled") {
    background = 16;
    terrainPower = 0.5;
    const start = between(5, 10);
    const end = between(36, 43);
    const wobble = smoothNoise(rng, 4);
    band = (x, y) => {
      const axis = ridgeX(y + 0.5) - 2.6;
      const across = Math.exp(-((x + 0.5 - axis) ** 2) / (2 * 2.3 ** 2));
      const along = 1 / (1 + Math.exp(-(y - start) / 1.6)) / (1 + Math.exp((y - end) / 1.6));
      return 96 * (1.2 - 0.55 * (y / N)) * across * along * (1 + 0.3 * wobble[y * N + Math.min(N - 1, Math.max(0, Math.round(axis)))]);
    };
    for (let k = 0; k < 3; k++) {
      const cy = between(start + 3, end - 3);
      cores.push({ cx: ridgeX(cy) - between(1.5, 4), cy, sx: between(1.6, 2.4), sy: between(2, 3.2), peak: between(45, 80) });
    }
  } else {
    background = 52;
    terrainPower = 0.32;
    for (let k = 0; k < 4; k++) {
      cores.push({ cx: between(6, 44), cy: between(4, 44), sx: between(6, 10), sy: between(6, 10), peak: between(25, 50) });
    }
  }

  const field = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      let value = background * (1 + 0.25 * broad[i]);
      if (band) value += band(x, y);
      for (const core of cores) {
        const dx = (x + 0.5 - core.cx) / core.sx;
        const dy = (y + 0.5 - core.cy) / core.sy;
        value += core.peak * Math.exp(-0.5 * (dx * dx + dy * dy));
      }
      value *= Math.pow(windwardFactor(x, y), terrainPower);
      value *= Math.exp(0.14 * texture[i]);
      field[i] = Math.max(0.1, value);
    }
  }
  return field;
}

const SPREAD: Record<ScenarioId, { base: number; extra: number; shift: number }> = {
  cloudburst: { base: 0.45, extra: 0.85, shift: 2.4 },
  stalled: { base: 0.32, extra: 0.75, shift: 2.0 },
  widespread: { base: 0.2, extra: 0.5, shift: 1.8 },
};

/** Read a fine field at a fractional position (bilinear, clamped at the edges). */
function sample(field: Float32Array, x: number, y: number): number {
  const cx = Math.min(N - 1, Math.max(0, x));
  const cy = Math.min(N - 1, Math.max(0, y));
  const x0 = Math.min(N - 2, Math.floor(cx));
  const y0 = Math.min(N - 2, Math.floor(cy));
  const tx = cx - x0;
  const ty = cy - y0;
  const a = field[y0 * N + x0];
  const b = field[y0 * N + x0 + 1];
  const c = field[(y0 + 1) * N + x0];
  const d = field[(y0 + 1) * N + x0 + 1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

/**
 * The simulated ensemble. Each member is the ground-reality field, nudged
 * sideways by a smooth displacement and multiplied by spatially smooth noise,
 * then rescaled so its 4 x 4 block averages equal the coarse field.
 */
export function buildEnsemble(id: ScenarioId, truth: Float32Array, coarse: Float32Array, seed: number): Float32Array[] {
  const rng = createRng(seed * 131 + SCENARIO_INDEX[id] * 7919 + 5);
  const { base, extra, shift } = SPREAD[id];
  // Where the script makes members disagree more (drives the confidence label).
  const doubt = smoothNoise(rng, 6);
  const amplitude = new Float32Array(N * N);
  for (let i = 0; i < amplitude.length; i++) amplitude[i] = 0.5 + 0.5 * Math.tanh(1.2 * doubt[i]);

  const members: Float32Array[] = [];
  for (let m = 0; m < MEMBERS; m++) {
    const noise = smoothNoise(rng, 2);
    const shiftX = smoothNoise(rng, 5);
    const shiftY = smoothNoise(rng, 5);
    const raw = new Float32Array(N * N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        const reach = shift * (0.4 + amplitude[i]);
        const moved = sample(truth, x + reach * shiftX[i], y + reach * shiftY[i]);
        raw[i] = moved * Math.exp((base + extra * amplitude[i]) * noise[i]);
      }
    }
    members.push(matchBlockAverages(raw, coarse));
  }
  return members;
}

export const CONFIDENCE_LIMITS = { high: 0.1, medium: 0.16 };

function confidenceFromSpread(relativeSpread: number): Confidence {
  if (relativeSpread < CONFIDENCE_LIMITS.high) return "High";
  if (relativeSpread < CONFIDENCE_LIMITS.medium) return "Medium";
  return "Low";
}

export const CONFIDENCE_LABELS: Confidence[] = ["High", "Medium", "Low"];

/** Run the whole scripted simulation for one scenario. */
export function simulateScenario(id: ScenarioId, seed: number): ScenarioResult {
  const truth = groundReality(id, seed);
  const coarse = blockAverage(truth);
  const coarseOnFine = repeatCoarse(coarse);
  const interp = bilinear(coarse);
  const members = buildEnsemble(id, truth, coarse, seed);

  const mean = new Float32Array(N * N);
  const spread = new Float32Array(N * N);
  const cellConfidence = new Uint8Array(N * N);
  let peak = 0;
  for (let i = 0; i < N * N; i++) {
    let sum = 0;
    for (let m = 0; m < MEMBERS; m++) sum += members[m][i];
    const mu = sum / MEMBERS;
    let variance = 0;
    for (let m = 0; m < MEMBERS; m++) variance += (members[m][i] - mu) ** 2;
    mean[i] = mu;
    spread[i] = Math.sqrt(variance / MEMBERS);
    cellConfidence[i] = CONFIDENCE_LABELS.indexOf(confidenceFromSpread(spread[i] / (mu + 1)));
    if (mu > peak) peak = mu;
  }
  const scaleMax = Math.max(50, Math.ceil(peak / 25) * 25);

  return { id, seed, truth, coarse, coarseOnFine, interp, members, mean, spread, cellConfidence, scaleMax };
}

/** Share of ensemble members above the threshold, per cell (0..1). */
export function exceedanceProbability(members: Float32Array[], threshold: number): Float32Array {
  const out = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    let hits = 0;
    for (let m = 0; m < members.length; m++) if (members[m][i] > threshold) hits++;
    out[i] = hits / members.length;
  }
  return out;
}

export const ALERT_RULES: { level: Exclude<AlertLevel, "None">; minChance: number }[] = [
  { level: "Severe", minChance: 0.7 },
  { level: "Warning", minChance: 0.4 },
  { level: "Watch", minChance: 0.15 },
];

export function alertFromChance(chance: number): AlertLevel {
  for (const rule of ALERT_RULES) if (chance >= rule.minChance) return rule.level;
  return "None";
}

/**
 * District summary. "Chance of heavy rain" is the share of ensemble members
 * in which at least MIN_CELLS_FOR_DISTRICT_HIT cells of the district exceed
 * the threshold.
 */
export function districtStats(world: World, sim: ScenarioResult, threshold: number): DistrictStat[] {
  return world.districts.map((district) => {
    let meanSum = 0;
    let spreadSum = 0;
    for (const i of district.cells) {
      meanSum += sim.mean[i];
      spreadSum += sim.spread[i];
    }
    const count = Math.max(1, district.cells.length);
    const expected = meanSum / count;
    const relativeSpread = spreadSum / count / (expected + 1);

    let hits = 0;
    for (const member of sim.members) {
      let cells = 0;
      for (const i of district.cells) {
        if (member[i] > threshold && ++cells >= MIN_CELLS_FOR_DISTRICT_HIT) break;
      }
      if (cells >= MIN_CELLS_FOR_DISTRICT_HIT) hits++;
    }
    const chance = hits / sim.members.length;

    return {
      id: district.id,
      name: district.name,
      expected,
      chance,
      relativeSpread,
      confidence: confidenceFromSpread(relativeSpread),
      alert: alertFromChance(chance),
    };
  });
}

const scenarioCache = new Map<string, ScenarioResult>();

/** Memoised simulateScenario, so switching scenarios in the UI is instant. */
export function getScenario(id: ScenarioId, seed: number = DEFAULT_SEED): ScenarioResult {
  const key = `${id}:${seed}`;
  let result = scenarioCache.get(key);
  if (!result) {
    result = simulateScenario(id, seed);
    scenarioCache.set(key, result);
  }
  return result;
}
