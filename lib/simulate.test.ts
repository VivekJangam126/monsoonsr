import { describe, expect, it } from "vitest";
import {
  B,
  C,
  MEMBERS,
  N,
  SCENARIOS,
  blockAverage,
  buildWorld,
  districtStats,
  exceedanceProbability,
  simulateScenario,
} from "./simulate";

const SEED = 2026;

describe("simulated world", () => {
  const world = buildWorld();

  it("has 12 districts and every land cell belongs to exactly one", () => {
    expect(world.districts).toHaveLength(12);
    let land = 0;
    for (let i = 0; i < N * N; i++) {
      if (world.sea[i]) expect(world.districtOf[i]).toBe(-1);
      else {
        land++;
        expect(world.districtOf[i]).toBeGreaterThanOrEqual(0);
      }
    }
    const assigned = world.districts.reduce((sum, d) => sum + d.cells.length, 0);
    expect(assigned).toBe(land);
    for (const d of world.districts) expect(d.cells.length).toBeGreaterThan(20);
  });
});

describe.each(SCENARIOS.map((s) => s.id))("scenario %s", (id) => {
  const sim = simulateScenario(id, SEED);

  it("has the expected grid sizes", () => {
    expect(N).toBe(C * B);
    expect(sim.truth).toHaveLength(N * N);
    expect(sim.coarse).toHaveLength(C * C);
    expect(sim.interp).toHaveLength(N * N);
    expect(sim.members).toHaveLength(MEMBERS);
  });

  it("coarse field is the 4 x 4 block average of the ground-reality field", () => {
    const expected = blockAverage(sim.truth);
    for (let c = 0; c < C * C; c++) expect(sim.coarse[c]).toBeCloseTo(expected[c], 4);
  });

  it("block averages of every ensemble member equal the coarse field", () => {
    for (const member of sim.members) {
      const averages = blockAverage(member);
      for (let c = 0; c < C * C; c++) {
        expect(Math.abs(averages[c] - sim.coarse[c])).toBeLessThan(1e-3 * Math.max(1, sim.coarse[c]));
      }
    }
  });

  it("rainfall is never negative", () => {
    for (const field of [sim.truth, sim.interp, ...sim.members]) {
      for (let i = 0; i < field.length; i++) expect(field[i]).toBeGreaterThanOrEqual(0);
    }
  });

  it("probabilities are between 0 and 1 and fall as the threshold rises", () => {
    let previous = Infinity;
    for (const threshold of [50, 100, 150, 200]) {
      const p = exceedanceProbability(sim.members, threshold);
      let total = 0;
      for (let i = 0; i < p.length; i++) {
        expect(p[i]).toBeGreaterThanOrEqual(0);
        expect(p[i]).toBeLessThanOrEqual(1);
        total += p[i];
      }
      expect(total).toBeLessThanOrEqual(previous);
      previous = total;
    }
    for (const stat of districtStats(buildWorld(), sim, 100)) {
      expect(stat.chance).toBeGreaterThanOrEqual(0);
      expect(stat.chance).toBeLessThanOrEqual(1);
      expect(["High", "Medium", "Low"]).toContain(stat.confidence);
    }
  });

  it("same seed gives the same output, a different seed does not", () => {
    const again = simulateScenario(id, SEED);
    expect(Array.from(again.truth)).toEqual(Array.from(sim.truth));
    expect(Array.from(again.coarse)).toEqual(Array.from(sim.coarse));
    for (let m = 0; m < MEMBERS; m++) expect(Array.from(again.members[m])).toEqual(Array.from(sim.members[m]));
    const other = simulateScenario(id, SEED + 1);
    expect(Array.from(other.truth)).not.toEqual(Array.from(sim.truth));
  });
});
