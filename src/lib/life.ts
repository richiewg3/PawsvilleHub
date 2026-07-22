/**
 * Conway's Game of Life engine (pure logic).
 *
 * The grid is a flat Uint8Array of 0/1. `age` tracks how long a cell has been
 * alive (for age-coloring). Edges optionally wrap (toroidal).
 */

export interface LifeState {
  cols: number;
  rows: number;
  cells: Uint8Array;
  age: Uint16Array;
  generation: number;
}

export function createLife(cols: number, rows: number): LifeState {
  return {
    cols,
    rows,
    cells: new Uint8Array(cols * rows),
    age: new Uint16Array(cols * rows),
    generation: 0,
  };
}

export function idx(state: { cols: number }, x: number, y: number): number {
  return y * state.cols + x;
}

export function countLive(state: LifeState): number {
  let n = 0;
  for (let i = 0; i < state.cells.length; i++) n += state.cells[i];
  return n;
}

/**
 * Advance one generation. Returns a NEW state (immutable step) so callers can
 * keep references for React. `wrap` toggles toroidal edges.
 */
export function step(state: LifeState, wrap: boolean): LifeState {
  const { cols, rows, cells, age } = state;
  const next = new Uint8Array(cells.length);
  const nextAge = new Uint16Array(cells.length);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          let nx = x + dx;
          let ny = y + dy;
          if (wrap) {
            nx = (nx + cols) % cols;
            ny = (ny + rows) % rows;
          } else if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) {
            continue;
          }
          n += cells[ny * cols + nx];
        }
      }
      const i = y * cols + x;
      const alive = cells[i] === 1;
      const willLive = alive ? n === 2 || n === 3 : n === 3;
      next[i] = willLive ? 1 : 0;
      nextAge[i] = willLive ? (alive ? Math.min(age[i] + 1, 0xffff) : 1) : 0;
    }
  }

  return { cols, rows, cells: next, age: nextAge, generation: state.generation + 1 };
}

export function clear(state: LifeState): LifeState {
  return createLife(state.cols, state.rows);
}

export function randomize(state: LifeState, density: number, rand: () => number = Math.random): LifeState {
  const cells = new Uint8Array(state.cells.length);
  const age = new Uint16Array(state.cells.length);
  for (let i = 0; i < cells.length; i++) {
    if (rand() < density) {
      cells[i] = 1;
      age[i] = 1;
    }
  }
  return { ...state, cells, age, generation: 0 };
}

export function toggle(state: LifeState, x: number, y: number, value?: 0 | 1): LifeState {
  if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return state;
  const cells = state.cells.slice();
  const age = state.age.slice();
  const i = y * state.cols + x;
  const v = value ?? (cells[i] ? 0 : 1);
  cells[i] = v;
  age[i] = v ? Math.max(age[i], 1) : 0;
  return { ...state, cells, age };
}

/** RLE-free simple pattern: array of [x,y] offsets placed at a top-left origin. */
export type Pattern = ReadonlyArray<readonly [number, number]>;

export function placePattern(state: LifeState, pattern: Pattern, ox: number, oy: number): LifeState {
  const cells = state.cells.slice();
  const age = state.age.slice();
  for (const [dx, dy] of pattern) {
    const x = ox + dx;
    const y = oy + dy;
    if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) continue;
    const i = y * state.cols + x;
    cells[i] = 1;
    age[i] = 1;
  }
  return { ...state, cells, age };
}

/** Serialize live cells to a compact string for export / sharing. */
export function serialize(state: LifeState): string {
  const live: number[] = [];
  for (let i = 0; i < state.cells.length; i++) if (state.cells[i]) live.push(i);
  return JSON.stringify({ c: state.cols, r: state.rows, l: live });
}

export function deserialize(text: string): LifeState | null {
  try {
    const data = JSON.parse(text) as { c: number; r: number; l: number[] };
    if (
      !Number.isInteger(data.c) ||
      !Number.isInteger(data.r) ||
      data.c <= 0 ||
      data.r <= 0 ||
      data.c > 500 ||
      data.r > 500 ||
      !Array.isArray(data.l)
    ) {
      return null;
    }
    const state = createLife(data.c, data.r);
    for (const i of data.l) {
      if (Number.isInteger(i) && i >= 0 && i < state.cells.length) {
        state.cells[i] = 1;
        state.age[i] = 1;
      }
    }
    return state;
  } catch {
    return null;
  }
}

export const PATTERNS: Record<string, { label: string; pattern: Pattern }> = {
  glider: {
    label: "Glider",
    pattern: [
      [1, 0],
      [2, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
  },
  blinker: {
    label: "Blinker",
    pattern: [
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
  pulsar: {
    label: "Pulsar",
    pattern: pulsar(),
  },
  lwss: {
    label: "Lightweight Spaceship",
    pattern: [
      [1, 0],
      [4, 0],
      [0, 1],
      [0, 2],
      [4, 2],
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
    ],
  },
  gun: {
    label: "Gosper Glider Gun",
    pattern: gosperGun(),
  },
};

function pulsar(): Pattern {
  const coords: [number, number][] = [];
  const base = [2, 3, 4, 8, 9, 10];
  // Build the classic pulsar from its symmetric bar segments.
  const add = (x: number, y: number) => coords.push([x, y]);
  for (const i of base) {
    add(i, 0);
    add(i, 5);
    add(i, 7);
    add(i, 12);
  }
  const rowsWithBars = [2, 3, 4, 8, 9, 10];
  const cols = [0, 5, 7, 12];
  for (const y of rowsWithBars) {
    for (const x of cols) {
      add(x, y);
    }
  }
  return coords;
}

function gosperGun(): Pattern {
  return [
    [24, 0],
    [22, 1],
    [24, 1],
    [12, 2],
    [13, 2],
    [20, 2],
    [21, 2],
    [34, 2],
    [35, 2],
    [11, 3],
    [15, 3],
    [20, 3],
    [21, 3],
    [34, 3],
    [35, 3],
    [0, 4],
    [1, 4],
    [10, 4],
    [16, 4],
    [20, 4],
    [21, 4],
    [0, 5],
    [1, 5],
    [10, 5],
    [14, 5],
    [16, 5],
    [17, 5],
    [22, 5],
    [24, 5],
    [10, 6],
    [16, 6],
    [24, 6],
    [11, 7],
    [15, 7],
    [12, 8],
    [13, 8],
  ];
}
