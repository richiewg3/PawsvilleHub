import { useCallback, useEffect, useRef, useState } from "react";
import { PortalShell } from "../components/PortalShell";
import { usePersistentState } from "../lib/usePersistentState";
import { randomSeed } from "../lib/rng";
import {
  DEFAULT_PARAMS,
  PALETTES,
  generateWorld,
  type World,
  type WorldParams,
} from "../lib/worldgen";

/**
 * Procedural World Generator — deterministic stylized maps from a seed. Pan,
 * zoom, tweak parameters, copy/save seeds, export as PNG.
 */

interface SavedWorld {
  seed: string;
  name: string;
  params: WorldParams;
}

export default function WorldGenerator() {
  const [params, setParams] = useState<WorldParams>({ seed: randomSeed(), ...DEFAULT_PARAMS });
  const [world, setWorld] = useState<World | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saved, setSaved] = usePersistentState<SavedWorld[]>("wg-saved", []);
  const [message, setMessage] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ scale: 1, ox: 0, oy: 0 });

  // Generate (deferred so the UI can show a "generating" state without blocking).
  const generate = useCallback((p: WorldParams) => {
    setGenerating(true);
    // Yield to the browser so the spinner paints before the (synchronous) work.
    window.setTimeout(() => {
      const w = generateWorld(p);
      setWorld(w);
      view.current = { scale: 1, ox: 0, oy: 0 };
      setGenerating(false);
    }, 16);
  }, []);

  // Initial world.
  useEffect(() => {
    generate(params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render whenever world changes.
  useEffect(() => {
    if (world) renderWorld(canvasRef.current, world, view.current);
  }, [world]);

  useEffect(() => {
    const onResize = () => world && renderWorld(canvasRef.current, world, view.current);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [world]);

  const regenerate = () => generate(params);
  const newRandom = () => {
    const p = { ...params, seed: randomSeed() };
    setParams(p);
    generate(p);
  };

  const copySeed = async () => {
    try {
      await navigator.clipboard.writeText(params.seed);
      setMessage("Seed copied");
    } catch {
      setMessage(`Seed: ${params.seed}`);
    }
  };

  const saveWorld = () => {
    if (!world) return;
    setSaved((s) => [...s, { seed: params.seed, name: world.summary.name, params }]);
    setMessage(`Saved ${world.summary.name}`);
  };
  const loadSaved = (sw: SavedWorld) => {
    setParams(sw.params);
    generate(sw.params);
  };
  const deleteSaved = (i: number) => setSaved((s) => s.filter((_, idx) => idx !== i));

  const exportImage = () => {
    const canvas = canvasRef.current;
    if (!canvas || !world) return;
    // Render a clean full-resolution version to an offscreen canvas.
    const off = document.createElement("canvas");
    const px = 8;
    off.width = world.size * px;
    off.height = world.size * px;
    const octx = off.getContext("2d");
    if (!octx) return;
    paintCells(octx, world, px);
    off.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `world-${params.seed}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
      setMessage("Exported PNG");
    });
  };

  // Pan & zoom.
  const drag = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !world) return;
    view.current.ox += e.clientX - drag.current.x;
    view.current.oy += e.clientY - drag.current.y;
    drag.current = { x: e.clientX, y: e.clientY };
    renderWorld(canvasRef.current, world, view.current);
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onWheel = (e: React.WheelEvent) => {
    if (!world) return;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    view.current.scale = Math.max(0.5, Math.min(6, view.current.scale * factor));
    renderWorld(canvasRef.current, world, view.current);
  };

  const setParam = <K extends keyof WorldParams>(key: K, value: WorldParams[K]) => setParams((p) => ({ ...p, [key]: value }));

  return (
    <PortalShell title="Procedural World Generator" subtitle="seed-reproducible maps" accent="#c6ff8a">
      <div className="wg">
        <aside className="glass wg-panel">
          <div className="wg-seed-row">
            <div className="wg-field">
              <label htmlFor="wg-seed">Seed</label>
              <input id="wg-seed" className="field" value={params.seed} onChange={(e) => setParam("seed", e.target.value)} spellCheck={false} />
            </div>
            <button type="button" className="btn btn-sm" onClick={copySeed} aria-label="Copy seed">⧉</button>
          </div>
          <div className="wg-gen-row">
            <button type="button" className="btn btn-sm primary" onClick={regenerate}>Regenerate</button>
            <button type="button" className="btn btn-sm" onClick={newRandom}>Random</button>
          </div>

          <Slider label="World size" min={48} max={192} step={8} value={params.size} onChange={(v) => setParam("size", v)} suffix="px" />
          <Slider label="Water level" min={0} max={1} step={0.02} value={params.water} onChange={(v) => setParam("water", v)} percent />
          <Slider label="Mountains" min={0} max={1} step={0.02} value={params.mountains} onChange={(v) => setParam("mountains", v)} percent />
          <Slider label="Forest density" min={0} max={1} step={0.02} value={params.forest} onChange={(v) => setParam("forest", v)} percent />
          <Slider label="Temperature" min={0} max={1} step={0.02} value={params.temperature} onChange={(v) => setParam("temperature", v)} percent />
          <Slider label="Moisture" min={0} max={1} step={0.02} value={params.moisture} onChange={(v) => setParam("moisture", v)} percent />
          <Slider label="Settlements" min={0} max={1} step={0.02} value={params.settlements} onChange={(v) => setParam("settlements", v)} percent />

          <div className="wg-field">
            <label htmlFor="wg-pal">Palette</label>
            <select id="wg-pal" className="field" value={params.palette} onChange={(e) => setParam("palette", e.target.value)}>
              {Object.keys(PALETTES).map((k) => (
                <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)}</option>
              ))}
            </select>
          </div>

          <div className="wg-actions">
            <button type="button" className="btn btn-sm" onClick={saveWorld} disabled={!world}>Save world</button>
            <button type="button" className="btn btn-sm" onClick={exportImage} disabled={!world}>Export PNG</button>
          </div>

          {saved.length > 0 && (
            <div className="wg-saved">
              <span className="wg-sublabel">Saved worlds</span>
              {saved.map((sw, i) => (
                <div key={i} className="wg-saved-item">
                  <button type="button" className="btn btn-sm" onClick={() => loadSaved(sw)}>{sw.name}</button>
                  <button type="button" className="btn btn-sm" onClick={() => deleteSaved(i)} aria-label={`Delete ${sw.name}`}>✕</button>
                </div>
              ))}
            </div>
          )}
        </aside>

        <div className="wg-main">
          <div className="wg-canvas-wrap">
            <canvas
              ref={canvasRef}
              className="wg-canvas"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
              onWheel={onWheel}
              role="img"
              aria-label={world ? `Generated world map: ${world.summary.name}, ${world.summary.climate}, dominant biome ${world.summary.dominantBiome}, ${world.summary.settlementCount} settlements.` : "World map"}
              style={{ cursor: "grab", touchAction: "none" }}
            />
            {generating && <div className="wg-generating" role="status">Generating…</div>}
          </div>

          {world && (
            <div className="glass wg-summary">
              <div className="wg-sum-item"><span>World</span><strong>{world.summary.name}</strong></div>
              <div className="wg-sum-item"><span>Climate</span><strong>{world.summary.climate}</strong></div>
              <div className="wg-sum-item"><span>Dominant biome</span><strong>{world.summary.dominantBiome}</strong></div>
              <div className="wg-sum-item"><span>Settlements</span><strong>{world.summary.settlementCount}</strong></div>
              <div className="wg-sum-item"><span>Peak elevation</span><strong>{world.summary.highestElevation.toLocaleString()} m</strong></div>
            </div>
          )}
          <p className="wg-msg" role="status" aria-live="polite">{message} <span className="wg-hint">· drag to pan · scroll to zoom</span></p>
        </div>
      </div>

      <style>{`
        .wg { display: grid; grid-template-columns: 280px 1fr; gap: 16px; flex: 1; align-items: start; }
        .wg-panel { padding: 16px; display: flex; flex-direction: column; gap: 12px; position: sticky; top: 16px; }
        .wg-seed-row { display: flex; gap: 8px; align-items: flex-end; }
        .wg-field { display: flex; flex-direction: column; gap: 4px; flex: 1; }
        .wg-gen-row { display: flex; gap: 8px; }
        .wg-actions { display: flex; gap: 8px; }
        .wg-saved { display: flex; flex-direction: column; gap: 6px; border-top: 1px solid var(--border); padding-top: 10px; }
        .wg-sublabel, .wg-saved .wg-sublabel { font-size: 0.75rem; color: var(--text-faint); text-transform: uppercase; letter-spacing: 0.08em; }
        .wg-saved-item { display: flex; gap: 4px; }
        .wg-saved-item .btn:first-child { flex: 1; justify-content: flex-start; }
        .wg-main { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
        .wg-canvas-wrap { position: relative; aspect-ratio: 1; width: 100%; max-height: 70vh; }
        .wg-canvas { width: 100%; height: 100%; border-radius: var(--radius); border: 1px solid var(--border); background: #071019; display: block; }
        .wg-generating { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(5,6,10,0.5); border-radius: var(--radius); color: var(--text-dim); }
        .wg-summary { padding: 14px 16px; display: flex; flex-wrap: wrap; gap: 20px; }
        .wg-sum-item { display: flex; flex-direction: column; gap: 2px; }
        .wg-sum-item span { font-size: 0.72rem; color: var(--text-faint); text-transform: uppercase; letter-spacing: 0.06em; }
        .wg-sum-item strong { font-size: 0.95rem; }
        .wg-msg { font-size: 0.8rem; color: var(--text-faint); margin: 0; }
        .wg-hint { opacity: 0.7; }
        @media (max-width: 780px) {
          .wg { grid-template-columns: 1fr; }
          .wg-panel { position: static; }
        }
      `}</style>
    </PortalShell>
  );
}

function Slider({
  label, min, max, step, value, onChange, percent, suffix,
}: {
  label: string; min: number; max: number; step: number; value: number;
  onChange: (v: number) => void; percent?: boolean; suffix?: string;
}) {
  const display = percent ? `${Math.round(value * 100)}%` : `${value}${suffix ?? ""}`;
  return (
    <div className="wg-slider">
      <div className="wg-slider-head">
        <label>{label}</label>
        <span className="wg-slider-val">{display}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
      <style>{`
        .wg-slider { display: flex; flex-direction: column; gap: 3px; }
        .wg-slider-head { display: flex; justify-content: space-between; }
        .wg-slider-val { font-family: var(--mono); font-size: 0.78rem; color: var(--text-dim); }
        .wg-slider input { width: 100%; accent-color: var(--accent); }
      `}</style>
    </div>
  );
}

function renderWorld(canvas: HTMLCanvasElement | null, world: World, view: { scale: number; ox: number; oy: number }) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, rect.width * dpr);
  canvas.height = Math.max(1, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  const W = rect.width;
  const H = rect.height;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(view.ox, view.oy);
  const base = Math.min(W, H) / world.size;
  const px = base * view.scale;
  const originX = (W - px * world.size) / 2;
  const originY = (H - px * world.size) / 2;
  ctx.translate(originX, originY);
  paintCells(ctx, world, px);
  ctx.restore();
}

function paintCells(ctx: CanvasRenderingContext2D, world: World, px: number) {
  const pal = PALETTES[world.params.palette] ?? PALETTES.verdant;
  const size = world.size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = world.cells[y * size + x];
      let color = pal[c.biome];
      // Subtle shading by elevation for depth.
      if (c.biome !== "ocean" && c.biome !== "shallow") {
        const shade = 0.8 + c.elevation * 0.4;
        color = shadeColor(color, shade);
      }
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x * px), Math.floor(y * px), Math.ceil(px), Math.ceil(px));
      if (c.river) {
        ctx.fillStyle = "#2f7fbf";
        ctx.fillRect(Math.floor(x * px), Math.floor(y * px), Math.ceil(px), Math.ceil(px));
      } else if (c.road) {
        ctx.fillStyle = "rgba(120,90,60,0.8)";
        ctx.fillRect(Math.floor(x * px + px * 0.3), Math.floor(y * px + px * 0.3), Math.ceil(px * 0.4), Math.ceil(px * 0.4));
      }
    }
  }
  // Settlements as markers.
  for (const s of world.settlements) {
    const r = s.size === "city" ? px * 1.2 : s.size === "town" ? px * 0.9 : px * 0.6;
    ctx.beginPath();
    ctx.arc(s.x * px + px / 2, s.y * px + px / 2, Math.max(2, r), 0, Math.PI * 2);
    ctx.fillStyle = "#fff2c8";
    ctx.strokeStyle = "#5a3a1a";
    ctx.lineWidth = Math.max(1, px * 0.15);
    ctx.fill();
    ctx.stroke();
  }
}

function shadeColor(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}
