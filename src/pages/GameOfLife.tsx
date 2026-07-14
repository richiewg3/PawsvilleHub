import { useCallback, useEffect, useRef, useState } from "react";
import { PortalShell } from "../components/PortalShell";
import { usePersistentState } from "../lib/usePersistentState";
import {
  PATTERNS,
  clear,
  countLive,
  createLife,
  deserialize,
  placePattern,
  randomize,
  serialize,
  step,
  toggle,
  type LifeState,
} from "../lib/life";

/**
 * Conway's Game of Life — editable grid, presets, speed control, wrapping,
 * age-coloring, import/export and saved patterns. Rendered on a canvas.
 */

const COLS = 90;
const ROWS = 56;

interface SavedPattern {
  name: string;
  data: string;
}

export default function GameOfLife() {
  const [state, setState] = useState<LifeState>(() => createLife(COLS, ROWS));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(10); // generations per second
  const [wrap, setWrap] = usePersistentState<boolean>("gol-wrap", true);
  const [ageColor, setAgeColor] = usePersistentState<boolean>("gol-age", true);
  const [zoom, setZoom] = useState(1);
  const [saved, setSaved] = usePersistentState<SavedPattern[]>("gol-saved", []);
  const [message, setMessage] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const runningRef = useRef(running);
  runningRef.current = running;

  const live = countLive(state);

  // Simulation loop (setTimeout paced by speed; paused when tab hidden).
  useEffect(() => {
    if (!running) return;
    let timer = 0;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      if (!document.hidden) {
        setState((s) => step(s, wrap));
      }
      timer = window.setTimeout(tick, 1000 / speed);
    };
    timer = window.setTimeout(tick, 1000 / speed);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [running, speed, wrap]);

  // Render.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    draw(ctx, canvas, stateRef.current, ageColor, zoom);
  }, [state, ageColor, zoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onResize = () => {
      const ctx = canvas.getContext("2d");
      if (ctx) draw(ctx, canvas, stateRef.current, ageColor, zoom);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [ageColor, zoom]);

  // ---- Editing (click / drag to paint) ----
  const painting = useRef<0 | 1 | null>(null);

  const cellFromEvent = (e: React.PointerEvent): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cw = rect.width / COLS;
    const ch = rect.height / ROWS;
    const x = Math.floor((e.clientX - rect.left) / cw);
    const y = Math.floor((e.clientY - rect.top) / ch);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { x, y };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const cell = cellFromEvent(e);
    if (!cell) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const current = stateRef.current.cells[cell.y * COLS + cell.x];
    const val: 0 | 1 = current ? 0 : 1;
    painting.current = val;
    setState((s) => toggle(s, cell.x, cell.y, val));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (painting.current === null) return;
    const cell = cellFromEvent(e);
    if (!cell) return;
    setState((s) => toggle(s, cell.x, cell.y, painting.current ?? 1));
  };
  const onPointerUp = () => {
    painting.current = null;
  };

  // ---- Actions ----
  const advanceOne = () => setState((s) => step(s, wrap));
  const doClear = () => {
    setRunning(false);
    setState((s) => clear(s));
  };
  const doRandom = () => {
    setState((s) => randomize(s, 0.28));
    setMessage("Randomized");
  };

  const loadPreset = useCallback((key: string) => {
    const preset = PATTERNS[key];
    if (!preset) return;
    setRunning(false);
    const fresh = createLife(COLS, ROWS);
    // Center the pattern.
    const maxX = Math.max(...preset.pattern.map((p) => p[0]));
    const maxY = Math.max(...preset.pattern.map((p) => p[1]));
    const ox = Math.floor((COLS - maxX) / 2);
    const oy = Math.floor((ROWS - maxY) / 2);
    setState(placePattern(fresh, preset.pattern, ox, oy));
    setMessage(`Loaded ${preset.label}`);
  }, []);

  const exportState = async () => {
    const text = serialize(stateRef.current);
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied state to clipboard");
    } catch {
      // Fallback: download.
      const blob = new Blob([text], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "life-pattern.json";
      a.click();
      setMessage("Downloaded pattern JSON");
    }
  };

  const importState = () => {
    const text = prompt("Paste a Game of Life state (JSON):");
    if (!text) return;
    const parsed = deserialize(text);
    if (!parsed) {
      setMessage("⚠ Invalid or unsupported pattern data");
      return;
    }
    setRunning(false);
    // Re-fit into our grid dimensions if needed.
    if (parsed.cols === COLS && parsed.rows === ROWS) {
      setState(parsed);
    } else {
      const fresh = createLife(COLS, ROWS);
      const cells = fresh.cells.slice();
      const age = fresh.age.slice();
      for (let y = 0; y < Math.min(parsed.rows, ROWS); y++) {
        for (let x = 0; x < Math.min(parsed.cols, COLS); x++) {
          if (parsed.cells[y * parsed.cols + x]) {
            cells[y * COLS + x] = 1;
            age[y * COLS + x] = 1;
          }
        }
      }
      setState({ ...fresh, cells, age });
    }
    setMessage("Imported pattern");
  };

  const savePattern = () => {
    const name = prompt("Name this pattern:");
    if (!name) return;
    setSaved((s) => [...s, { name, data: serialize(stateRef.current) }]);
    setMessage(`Saved "${name}"`);
  };
  const loadSaved = (data: string) => {
    const parsed = deserialize(data);
    if (parsed) {
      setRunning(false);
      setState(parsed);
      setMessage("Loaded saved pattern");
    }
  };
  const deleteSaved = (i: number) => setSaved((s) => s.filter((_, idx) => idx !== i));

  return (
    <PortalShell title="Conway's Game of Life" subtitle="cellular automaton" accent="#8affc1">
      <div className="gol">
        <div className="glass gol-bar">
          <div className="gol-group">
            <button type="button" className="btn primary" onClick={() => setRunning((r) => !r)} aria-pressed={running}>
              {running ? "⏸ Pause" : "▶ Start"}
            </button>
            <button type="button" className="btn" onClick={advanceOne} disabled={running}>
              Step
            </button>
            <button type="button" className="btn" onClick={doRandom}>
              Randomize
            </button>
            <button type="button" className="btn" onClick={doClear}>
              Clear
            </button>
          </div>

          <div className="gol-group">
            <label htmlFor="gol-speed">Speed</label>
            <input id="gol-speed" type="range" min={1} max={40} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Simulation speed" />
            <span className="gol-speed-val">{speed}/s</span>
          </div>

          <div className="gol-group gol-stats" aria-live="polite">
            <span>Gen <strong>{state.generation}</strong></span>
            <span>Alive <strong>{live}</strong></span>
          </div>
        </div>

        <div className="glass gol-bar gol-bar-2">
          <div className="gol-group">
            <span className="gol-label">Presets:</span>
            {Object.entries(PATTERNS).map(([key, p]) => (
              <button key={key} type="button" className="btn btn-sm" onClick={() => loadPreset(key)}>
                {p.label}
              </button>
            ))}
          </div>
          <div className="gol-group">
            <ToggleChip label="Wrap edges" checked={wrap} onChange={setWrap} />
            <ToggleChip label="Age colors" checked={ageColor} onChange={setAgeColor} />
            <label htmlFor="gol-zoom" className="gol-label">Zoom</label>
            <input id="gol-zoom" type="range" min={1} max={3} step={0.25} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
          </div>
        </div>

        <div className="gol-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="gol-canvas"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            role="img"
            aria-label={`Game of Life grid, ${COLS} by ${ROWS} cells, generation ${state.generation}, ${live} live cells. Click or drag to toggle cells.`}
            style={{ cursor: "crosshair", touchAction: "none" }}
          />
        </div>

        <div className="glass gol-bar gol-bar-3">
          <div className="gol-group">
            <button type="button" className="btn btn-sm" onClick={exportState}>Export</button>
            <button type="button" className="btn btn-sm" onClick={importState}>Import</button>
            <button type="button" className="btn btn-sm" onClick={savePattern} disabled={live === 0}>Save pattern</button>
          </div>
          <div className="gol-group gol-saved">
            {saved.length === 0 && <span className="gol-label">No saved patterns yet</span>}
            {saved.map((p, i) => (
              <span key={i} className="gol-saved-chip">
                <button type="button" className="btn btn-sm" onClick={() => loadSaved(p.data)}>{p.name}</button>
                <button type="button" className="btn btn-sm gol-del" onClick={() => deleteSaved(i)} aria-label={`Delete ${p.name}`}>✕</button>
              </span>
            ))}
          </div>
          <span className="gol-msg" role="status" aria-live="polite">{message}</span>
        </div>
      </div>

      <style>{`
        .gol { display: flex; flex-direction: column; gap: 12px; flex: 1; }
        .gol-bar { padding: 12px 14px; display: flex; align-items: center; gap: 16px; flex-wrap: wrap; justify-content: space-between; }
        .gol-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .gol-stats { font-size: 0.9rem; color: var(--text-dim); }
        .gol-stats strong { color: var(--text); font-family: var(--mono); }
        .gol-speed-val { font-family: var(--mono); font-size: 0.85rem; color: var(--text-dim); min-width: 42px; }
        .gol-label { font-size: 0.82rem; color: var(--text-dim); }
        .gol-canvas-wrap { flex: 1; min-height: 300px; display: flex; }
        .gol-canvas {
          width: 100%; flex: 1; border-radius: var(--radius); border: 1px solid var(--border);
          background: #070a12; min-height: 300px; display: block;
        }
        input[type="range"] { accent-color: var(--accent); }
        .gol-saved { flex: 1; }
        .gol-saved-chip { display: inline-flex; align-items: center; gap: 2px; }
        .gol-del { padding: 5px 7px; }
        .gol-msg { font-size: 0.82rem; color: var(--text-faint); }
        @media (max-width: 640px) { .gol-bar { gap: 10px; } }
      `}</style>
    </PortalShell>
  );
}

function ToggleChip({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`gol-chip ${checked ? "on" : ""}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
      <style>{`
        .gol-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; border: 1px solid var(--border); font-size: 0.8rem; cursor: pointer; user-select: none; }
        .gol-chip.on { border-color: color-mix(in srgb, var(--accent) 55%, transparent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
        .gol-chip input { accent-color: var(--accent); }
      `}</style>
    </label>
  );
}

function draw(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, state: LifeState, ageColor: boolean, zoom: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, rect.width * dpr);
  canvas.height = Math.max(1, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const W = rect.width;
  const H = rect.height;
  ctx.clearRect(0, 0, W, H);

  const cw = (W / state.cols) * zoom;
  const ch = (H / state.rows) * zoom;
  const offX = (W - cw * state.cols) / 2;
  const offY = (H - ch * state.rows) / 2;

  // Grid lines (subtle) only when cells are large enough.
  if (cw > 5) {
    ctx.strokeStyle = "rgba(140,170,255,0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= state.cols; x++) {
      ctx.moveTo(offX + x * cw, offY);
      ctx.lineTo(offX + x * cw, offY + ch * state.rows);
    }
    for (let y = 0; y <= state.rows; y++) {
      ctx.moveTo(offX, offY + y * ch);
      ctx.lineTo(offX + cw * state.cols, offY + y * ch);
    }
    ctx.stroke();
  }

  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      const i = y * state.cols + x;
      if (!state.cells[i]) continue;
      const age = state.age[i];
      if (ageColor) {
        const hue = Math.max(140, 200 - Math.min(age, 60) * 2);
        ctx.fillStyle = `hsl(${hue}, 90%, ${Math.max(45, 70 - age)}%)`;
      } else {
        ctx.fillStyle = "#8affc1";
      }
      ctx.shadowBlur = cw > 4 ? 6 : 0;
      ctx.shadowColor = ctx.fillStyle as string;
      const px = offX + x * cw;
      const py = offY + y * ch;
      ctx.fillRect(px + 0.5, py + 0.5, cw - 1, ch - 1);
    }
  }
  ctx.shadowBlur = 0;
}
