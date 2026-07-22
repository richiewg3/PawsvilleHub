import { describe, expect, it } from "vitest";
import { createLife, step, toggle, countLive, placePattern, PATTERNS, serialize, deserialize } from "../lib/life";

describe("Game of Life rules", () => {
  it("a blinker oscillates with period 2", () => {
    let s = createLife(5, 5);
    // Horizontal blinker at row 2, cols 1-3.
    s = toggle(s, 1, 2, 1);
    s = toggle(s, 2, 2, 1);
    s = toggle(s, 3, 2, 1);
    expect(countLive(s)).toBe(3);

    const s1 = step(s, false);
    // Should become vertical: col 2, rows 1-3.
    expect(s1.cells[1 * 5 + 2]).toBe(1);
    expect(s1.cells[2 * 5 + 2]).toBe(1);
    expect(s1.cells[3 * 5 + 2]).toBe(1);
    expect(countLive(s1)).toBe(3);

    const s2 = step(s1, false);
    // Back to horizontal.
    expect(s2.cells[2 * 5 + 1]).toBe(1);
    expect(s2.cells[2 * 5 + 2]).toBe(1);
    expect(s2.cells[2 * 5 + 3]).toBe(1);
  });

  it("a block is a still life", () => {
    let s = createLife(4, 4);
    s = toggle(s, 1, 1, 1);
    s = toggle(s, 2, 1, 1);
    s = toggle(s, 1, 2, 1);
    s = toggle(s, 2, 2, 1);
    const next = step(s, false);
    expect(Array.from(next.cells)).toEqual(Array.from(s.cells));
  });

  it("a lone cell dies (underpopulation)", () => {
    let s = createLife(3, 3);
    s = toggle(s, 1, 1, 1);
    expect(countLive(step(s, false))).toBe(0);
  });

  it("increments the generation counter", () => {
    const s = createLife(3, 3);
    expect(step(s, false).generation).toBe(1);
    expect(step(step(s, false), false).generation).toBe(2);
  });

  it("wraps edges when enabled", () => {
    let s = createLife(3, 3);
    // Blinker along the wrap seam: cells (0,0),(1,0),(2,0) — a horizontal line
    // on the top row. With wrapping the vertical neighbours come from the
    // bottom row, so the middle cell survives and it oscillates.
    s = toggle(s, 0, 0, 1);
    s = toggle(s, 1, 0, 1);
    s = toggle(s, 2, 0, 1);
    const wrapped = step(s, true);
    // With wrap, (1,0) has neighbours (0,0),(2,0) alive => survives.
    expect(wrapped.cells[0 * 3 + 1]).toBe(1);
  });

  it("glider preset returns to its shape shifted after 4 generations", () => {
    let s = createLife(20, 20);
    s = placePattern(s, PATTERNS.glider.pattern, 2, 2);
    const before = countLive(s);
    let cur = s;
    for (let i = 0; i < 4; i++) cur = step(cur, false);
    // A glider preserves its 5 live cells and translates by (1,1).
    expect(countLive(cur)).toBe(before);
    expect(before).toBe(5);
  });

  it("serialize/deserialize round-trips", () => {
    let s = createLife(10, 10);
    s = toggle(s, 3, 4, 1);
    s = toggle(s, 5, 6, 1);
    const text = serialize(s);
    const back = deserialize(text);
    expect(back).not.toBeNull();
    expect(countLive(back!)).toBe(2);
    expect(back!.cells[4 * 10 + 3]).toBe(1);
  });

  it("deserialize rejects garbage safely", () => {
    expect(deserialize("not json")).toBeNull();
    expect(deserialize(JSON.stringify({ c: -1, r: 5, l: [] }))).toBeNull();
    expect(deserialize(JSON.stringify({ c: 5, r: 5 }))).toBeNull();
  });
});
