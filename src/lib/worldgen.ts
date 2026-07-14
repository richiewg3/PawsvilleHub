/**
 * Compact procedural world generator (pure logic).
 *
 * Produces a deterministic tile map from a string seed + parameters using
 * value-noise (seeded). Same seed + same params → identical world.
 */
import { createRng, type Rng } from "./rng";

export interface WorldParams {
  seed: string;
  size: number; // grid dimension (square)
  water: number; // 0..1 sea level
  mountains: number; // 0..1 amount of high terrain
  forest: number; // 0..1 forest density
  temperature: number; // 0..1 cold→hot
  moisture: number; // 0..1 dry→wet
  settlements: number; // 0..1 settlement density
  palette: string;
}

export type Biome =
  | "ocean"
  | "shallow"
  | "beach"
  | "plains"
  | "forest"
  | "hills"
  | "mountain"
  | "snow"
  | "desert";

export interface WorldCell {
  elevation: number; // 0..1
  moisture: number; // 0..1
  temperature: number; // 0..1
  biome: Biome;
  river: boolean;
  road: boolean;
}

export interface Settlement {
  x: number;
  y: number;
  name: string;
  size: "hamlet" | "town" | "city";
}

export interface World {
  params: WorldParams;
  size: number;
  cells: WorldCell[]; // size*size, row-major
  settlements: Settlement[];
  summary: WorldSummary;
}

export interface WorldSummary {
  name: string;
  climate: string;
  dominantBiome: string;
  settlementCount: number;
  highestElevation: number; // meters
}

export const DEFAULT_PARAMS: Omit<WorldParams, "seed"> = {
  size: 96,
  water: 0.42,
  mountains: 0.5,
  forest: 0.5,
  temperature: 0.5,
  moisture: 0.5,
  settlements: 0.5,
  palette: "verdant",
};

export const PALETTES: Record<string, Record<Biome, string>> = {
  verdant: {
    ocean: "#123a63",
    shallow: "#1f5c8a",
    beach: "#e3d5a3",
    plains: "#8fc35a",
    forest: "#3f8b3f",
    hills: "#6f9a45",
    mountain: "#8a8172",
    snow: "#eef3f7",
    desert: "#dcc37a",
  },
  arid: {
    ocean: "#1c4a5a",
    shallow: "#2c6f7a",
    beach: "#e8d9a8",
    plains: "#cbb45e",
    forest: "#7f9a3f",
    hills: "#b09a4c",
    mountain: "#9a7d5e",
    snow: "#f0ead6",
    desert: "#e6c56a",
  },
  frost: {
    ocean: "#20415f",
    shallow: "#356a86",
    beach: "#cdd6d9",
    plains: "#a7c6a1",
    forest: "#4d7a5c",
    hills: "#7f9a86",
    mountain: "#8f97a0",
    snow: "#f4f8fb",
    desert: "#c9cbb0",
  },
  ember: {
    ocean: "#3a1f3f",
    shallow: "#6a2f4a",
    beach: "#e0b48a",
    plains: "#c58a4a",
    forest: "#7a5a2f",
    hills: "#a06a3a",
    mountain: "#6a4a4a",
    snow: "#f0e0d0",
    desert: "#e6a55a",
  },
};

// Seeded value noise with fractal octaves.
function makeNoise(rng: Rng, size: number) {
  const gridSize = 8;
  const g = gridSize + 2;
  const grid: number[] = [];
  for (let i = 0; i < g * g; i++) grid.push(rng.next());

  const at = (gx: number, gy: number) => grid[(gy % g) * g + (gx % g)];
  const smooth = (t: number) => t * t * (3 - 2 * t);

  const sample = (x: number, y: number, freq: number) => {
    const fx = (x / size) * gridSize * freq;
    const fy = (y / size) * gridSize * freq;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const v00 = at(x0, y0);
    const v10 = at(x0 + 1, y0);
    const v01 = at(x0, y0 + 1);
    const v11 = at(x0 + 1, y0 + 1);
    const top = v00 + (v10 - v00) * tx;
    const bot = v01 + (v11 - v01) * tx;
    return top + (bot - top) * ty;
  };

  return (x: number, y: number) => {
    let amp = 1;
    let sum = 0;
    let norm = 0;
    for (let o = 0; o < 4; o++) {
      sum += sample(x, y, Math.pow(2, o)) * amp;
      norm += amp;
      amp *= 0.5;
    }
    return sum / norm;
  };
}

const SYLL_A = ["Ael", "Bru", "Cor", "Dun", "El", "Fen", "Gor", "Hal", "Ith", "Kel", "Lor", "Mor", "Nor", "Oro", "Pel", "Qui", "Ryn", "Sol", "Tor", "Vel"];
const SYLL_B = ["and", "aria", "beck", "dor", "eth", "field", "gard", "haven", "mere", "moor", "ness", "port", "ridge", "shire", "thorn", "vale", "wick", "wood"];

function makeName(rng: Rng): string {
  return rng.pick(SYLL_A) + rng.pick(SYLL_B);
}

export function generateWorld(params: WorldParams): World {
  const size = Math.max(16, Math.min(256, Math.floor(params.size)));
  const rng = createRng(params.seed);
  const elevNoise = makeNoise(rng, size);
  const moistNoise = makeNoise(rng, size);

  const cells: WorldCell[] = new Array(size * size);

  const cx = size / 2;
  const cy = size / 2;
  const maxDist = Math.sqrt(cx * cx + cy * cy);

  let highest = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Radial falloff creates an island bias.
      const dx = (x - cx) / maxDist;
      const dy = (y - cy) / maxDist;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const falloff = Math.max(0, 1 - Math.pow(dist * 1.15, 2.2));

      let e = elevNoise(x, y);
      e = e * 0.7 + falloff * 0.6;
      // Mountains param lifts high terrain.
      e = Math.pow(e, 1.3 - params.mountains * 0.6);
      e = Math.max(0, Math.min(1, e));

      const m = Math.max(0, Math.min(1, moistNoise(x, y) * 0.7 + params.moisture * 0.4));
      // Temperature falls with elevation and latitude.
      const lat = 1 - Math.abs((y / size) * 2 - 1);
      let temp = params.temperature * 0.5 + lat * 0.4 - e * 0.3;
      temp = Math.max(0, Math.min(1, temp));

      const biome = classify(e, m, temp, params.water, params.forest);
      if (e > highest) highest = e;
      cells[y * size + x] = { elevation: e, moisture: m, temperature: temp, biome, river: false, road: false };
    }
  }

  const settlements = placeSettlements(cells, size, params, rng);
  carveRoads(cells, size, settlements);
  carveRivers(cells, size, rng, params);

  const summary = summarize(params, cells, settlements, highest, rng);

  return { params, size, cells, settlements, summary };
}

function classify(e: number, m: number, temp: number, water: number, forest: number): Biome {
  if (e < water - 0.06) return "ocean";
  if (e < water) return "shallow";
  if (e < water + 0.03) return "beach";
  // Snow only caps the coldest, highest peaks; most high ground reads as mountain.
  if (e > 0.88 && temp < 0.3) return "snow";
  if (e > 0.8) return "mountain";
  if (e > 0.66) return "hills";
  if (temp > 0.7 && m < 0.35) return "desert";
  // Forest density lowers the moisture needed for tree cover, so the slider has
  // a visible effect on how green the world is.
  if (m > 0.62 - forest * 0.4 && e < 0.66) return "forest";
  return "plains";
}

const LAND: Biome[] = ["plains", "forest", "hills"];

function placeSettlements(cells: WorldCell[], size: number, params: WorldParams, rng: Rng): Settlement[] {
  const settlements: Settlement[] = [];
  const target = Math.round(2 + params.settlements * 14);
  const minGap = Math.max(4, size / 12);
  let attempts = 0;
  while (settlements.length < target && attempts < target * 60) {
    attempts++;
    const x = rng.int(0, size - 1);
    const y = rng.int(0, size - 1);
    const cell = cells[y * size + x];
    if (!LAND.includes(cell.biome)) continue;
    // Prefer near coast/flat land.
    if (cell.elevation > 0.7) continue;
    const tooClose = settlements.some((s) => Math.hypot(s.x - x, s.y - y) < minGap);
    if (tooClose) continue;
    const roll = rng.next();
    const sizeKind = roll > 0.8 ? "city" : roll > 0.5 ? "town" : "hamlet";
    settlements.push({ x, y, name: makeName(rng), size: sizeKind });
  }
  return settlements;
}

function carveRoads(cells: WorldCell[], size: number, settlements: Settlement[]): void {
  // Connect each settlement to its nearest neighbor with a simple line.
  for (let i = 0; i < settlements.length; i++) {
    let best = -1;
    let bestD = Infinity;
    for (let j = 0; j < settlements.length; j++) {
      if (i === j) continue;
      const d = Math.hypot(settlements[i].x - settlements[j].x, settlements[i].y - settlements[j].y);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    }
    if (best === -1) continue;
    line(settlements[i].x, settlements[i].y, settlements[best].x, settlements[best].y, (x, y) => {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      const c = cells[y * size + x];
      if (c.biome !== "ocean" && c.biome !== "shallow") c.road = true;
    });
  }
}

function carveRivers(cells: WorldCell[], size: number, rng: Rng, params: WorldParams): void {
  const riverCount = Math.round(1 + params.moisture * 4);
  for (let r = 0; r < riverCount; r++) {
    // Start from a high point, flow downhill to water.
    let x = rng.int(0, size - 1);
    let y = rng.int(0, size - 1);
    if (cells[y * size + x].elevation < 0.6) continue;
    for (let step = 0; step < size * 2; step++) {
      const c = cells[y * size + x];
      if (c.biome === "ocean" || c.biome === "shallow") break;
      c.river = true;
      // Move to lowest neighbor.
      let lx = x;
      let ly = y;
      let low = c.elevation;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          const e = cells[ny * size + nx].elevation;
          if (e < low) {
            low = e;
            lx = nx;
            ly = ny;
          }
        }
      }
      if (lx === x && ly === y) break;
      x = lx;
      y = ly;
    }
  }
}

function line(x0: number, y0: number, x1: number, y1: number, plot: (x: number, y: number) => void) {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    plot(x, y);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

function summarize(
  params: WorldParams,
  cells: WorldCell[],
  settlements: Settlement[],
  highest: number,
  rng: Rng,
): WorldSummary {
  const counts: Record<string, number> = {};
  let land = 0;
  for (const c of cells) {
    counts[c.biome] = (counts[c.biome] ?? 0) + 1;
    if (c.biome !== "ocean" && c.biome !== "shallow") land++;
  }
  const landBiomes = Object.entries(counts)
    .filter(([b]) => b !== "ocean" && b !== "shallow" && b !== "beach")
    .sort((a, b) => b[1] - a[1]);
  const dominant = landBiomes[0]?.[0] ?? "ocean";

  const temp = params.temperature;
  const moist = params.moisture;
  const climate =
    temp > 0.66
      ? moist > 0.6
        ? "Tropical"
        : "Arid & hot"
      : temp < 0.33
        ? moist > 0.6
          ? "Cold & wet"
          : "Frozen"
        : moist > 0.6
          ? "Temperate & humid"
          : "Temperate";

  const landPct = Math.round((land / cells.length) * 100);
  const kind = landPct < 25 ? "Isles" : landPct < 55 ? "Realm" : "Continent";

  return {
    name: `${makeName(rng)} ${kind}`,
    climate,
    dominantBiome: capitalize(dominant),
    settlementCount: settlements.length,
    highestElevation: Math.round(highest * 3800),
  };
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
