import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS, generateWorld, type WorldParams } from "../lib/worldgen";
import { createRng } from "../lib/rng";

const params = (seed: string, over: Partial<WorldParams> = {}): WorldParams => ({
  seed,
  ...DEFAULT_PARAMS,
  size: 64,
  ...over,
});

describe("Procedural world generator determinism", () => {
  it("produces identical worlds for the same seed + params", () => {
    const a = generateWorld(params("HELLO"));
    const b = generateWorld(params("HELLO"));
    expect(a.cells.map((c) => c.biome)).toEqual(b.cells.map((c) => c.biome));
    expect(a.summary).toEqual(b.summary);
    expect(a.settlements).toEqual(b.settlements);
  });

  it("produces different worlds for different seeds", () => {
    const a = generateWorld(params("SEED-A"));
    const b = generateWorld(params("SEED-B"));
    const same = a.cells.every((c, i) => c.biome === b.cells[i].biome);
    expect(same).toBe(false);
  });

  it("reacts to water level (more water => more ocean)", () => {
    const low = generateWorld(params("W", { water: 0.2 }));
    const high = generateWorld(params("W", { water: 0.7 }));
    const oceanLow = low.cells.filter((c) => c.biome === "ocean").length;
    const oceanHigh = high.cells.filter((c) => c.biome === "ocean").length;
    expect(oceanHigh).toBeGreaterThan(oceanLow);
  });

  it("reacts to forest density (more forest => more trees)", () => {
    const low = generateWorld(params("F", { forest: 0.1 }));
    const high = generateWorld(params("F", { forest: 0.95 }));
    const forestLow = low.cells.filter((c) => c.biome === "forest").length;
    const forestHigh = high.cells.filter((c) => c.biome === "forest").length;
    expect(forestHigh).toBeGreaterThan(forestLow);
  });

  it("summary has sensible fields", () => {
    const w = generateWorld(params("SUMMARY"));
    expect(w.summary.name).toMatch(/\w+/);
    expect(w.summary.settlementCount).toBe(w.settlements.length);
    expect(w.summary.highestElevation).toBeGreaterThan(0);
  });
});

describe("Seeded RNG", () => {
  it("is deterministic per seed", () => {
    const r1 = createRng("x");
    const r2 = createRng("x");
    const a = [r1.next(), r1.next(), r1.next()];
    const b = [r2.next(), r2.next(), r2.next()];
    expect(a).toEqual(b);
  });
  it("differs across seeds", () => {
    expect(createRng("a").next()).not.toBe(createRng("b").next());
  });
  it("int stays within bounds", () => {
    const r = createRng("bounds");
    for (let i = 0; i < 200; i++) {
      const n = r.int(3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });
});
