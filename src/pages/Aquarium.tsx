import { useEffect, useRef, useState } from "react";
import { PortalShell } from "../components/PortalShell";
import { usePersistentState } from "../lib/usePersistentState";
import { useSettings } from "../lib/settings";

/**
 * Interactive Aquarium — autonomous fish that avoid walls, flee the pointer,
 * chase food, and wander with organic, non-looping motion. Adjustable
 * lighting, water color and bubbles.
 */

interface AquariumPrefs {
  waterHue: number; // 0..360
  brightness: number; // 0.4..1.4
  bubbles: boolean;
  fishCount: number;
}

const DEFAULT_PREFS: AquariumPrefs = { waterHue: 200, brightness: 1, bubbles: true, fishCount: 8 };

interface Fish {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  hue: number;
  wanderAngle: number;
  wobble: number;
  speed: number;
}

interface Food {
  x: number;
  y: number;
  vy: number;
  life: number;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  speed: number;
}

export default function Aquarium() {
  const { motionEnabled } = useSettings();
  const [prefs, setPrefs] = usePersistentState<AquariumPrefs>("aquarium", DEFAULT_PREFS);
  const [paused, setPaused] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fishRef = useRef<Fish[]>([]);
  const foodRef = useRef<Food[]>([]);
  const bubbleRef = useRef<Bubble[]>([]);
  const pointerRef = useRef<{ x: number; y: number; active: boolean; ripple: number }>({ x: 0, y: 0, active: false, ripple: 0 });
  const sizeRef = useRef({ w: 0, h: 0 });
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const motionRef = useRef(motionEnabled);
  motionRef.current = motionEnabled;

  // Build initial fish once we know the size.
  const makeFish = (w: number, h: number): Fish => {
    const size = 10 + Math.random() * 14;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      size,
      hue: Math.floor(Math.random() * 360),
      wanderAngle: Math.random() * Math.PI * 2,
      wobble: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 0.9,
    };
  };

  const setFishCount = (n: number) => {
    const { w, h } = sizeRef.current;
    const cur = fishRef.current;
    if (n > cur.length) {
      for (let i = cur.length; i < n; i++) cur.push(makeFish(w || 800, h || 500));
    } else {
      cur.length = n;
    }
    setPrefs((p) => ({ ...p, fishCount: n }));
  };

  const addFish = () => setFishCount(Math.min(40, prefsRef.current.fishCount + 1));
  const removeFish = () => setFishCount(Math.max(0, prefsRef.current.fishCount - 1));

  const reset = () => {
    const { w, h } = sizeRef.current;
    fishRef.current = Array.from({ length: DEFAULT_PREFS.fishCount }, () => makeFish(w || 800, h || 500));
    foodRef.current = [];
    setPrefs(DEFAULT_PREFS);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      sizeRef.current = { w: rect.width, h: rect.height };
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Seed fish + bubbles now that we have a size.
    if (fishRef.current.length === 0) {
      fishRef.current = Array.from({ length: prefsRef.current.fishCount }, () => makeFish(sizeRef.current.w, sizeRef.current.h));
    }
    bubbleRef.current = Array.from({ length: 30 }, () => ({
      x: Math.random() * sizeRef.current.w,
      y: Math.random() * sizeRef.current.h,
      r: 1 + Math.random() * 3,
      speed: 0.3 + Math.random() * 0.8,
    }));

    const render = () => {
      const { w, h } = sizeRef.current;
      const prefs = prefsRef.current;

      // Water gradient background.
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      const hue = prefs.waterHue;
      const b = prefs.brightness;
      bg.addColorStop(0, `hsl(${hue}, 60%, ${Math.min(60, 22 * b)}%)`);
      bg.addColorStop(1, `hsl(${hue + 10}, 70%, ${Math.min(35, 8 * b)}%)`);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Light shafts.
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.06 * b;
      for (let i = 0; i < 3; i++) {
        const lx = w * (0.2 + i * 0.3);
        ctx.fillStyle = `hsl(${hue - 20}, 80%, 70%)`;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx + 60, 0);
        ctx.lineTo(lx + 160, h);
        ctx.lineTo(lx - 40, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Sand.
      ctx.fillStyle = `hsl(${hue + 30}, 25%, ${18 * b}%)`;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h - 22);
      for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h - 22 + Math.sin(x * 0.05) * 6);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Stones.
      ctx.fillStyle = `hsl(${hue}, 15%, ${14 * b}%)`;
      for (const [sx, sw, sh] of [[w * 0.15, 50, 20], [w * 0.55, 70, 26], [w * 0.82, 40, 16]] as const) {
        ctx.beginPath();
        ctx.ellipse(sx, h - 20, sw, sh, 0, Math.PI, 0);
        ctx.fill();
      }

      // Plants (gently sway).
      const tnow = performance.now() / 1000;
      for (let p = 0; p < 6; p++) {
        const px = (w / 6) * p + 30;
        const sway = motionRef.current && !pausedRef.current ? Math.sin(tnow + p) * 10 : 0;
        ctx.strokeStyle = `hsl(${120 + hue * 0.1}, 45%, ${28 * b}%)`;
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px, h - 18);
        ctx.quadraticCurveTo(px + sway, h - 70, px + sway * 1.5, h - 120);
        ctx.stroke();
      }

      const active = motionRef.current && !pausedRef.current;

      // Food.
      const food = foodRef.current;
      for (let i = food.length - 1; i >= 0; i--) {
        const f = food[i];
        if (active) {
          f.vy = Math.min(f.vy + 0.02, 1.2);
          f.y += f.vy;
          f.life -= 0.0015;
        }
        if (f.y > h - 24 || f.life <= 0) {
          food.splice(i, 1);
          continue;
        }
        ctx.fillStyle = "#ffcf6b";
        ctx.beginPath();
        ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bubbles.
      if (prefs.bubbles) {
        for (const bub of bubbleRef.current) {
          if (active) {
            bub.y -= bub.speed;
            bub.x += Math.sin(bub.y * 0.05) * 0.3;
            if (bub.y < -5) {
              bub.y = h;
              bub.x = Math.random() * w;
            }
          }
          ctx.strokeStyle = `hsla(${hue - 10}, 80%, 85%, 0.35)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(bub.x, bub.y, bub.r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Fish behaviour + draw.
      const ptr = pointerRef.current;
      for (const fish of fishRef.current) {
        if (active) updateFish(fish, w, h, food, ptr, tnow);
        drawFish(ctx, fish, b);
      }

      // Pointer ripple.
      if (ptr.ripple > 0) {
        ctx.strokeStyle = `hsla(${hue}, 90%, 85%, ${ptr.ripple})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ptr.x, ptr.y, (1 - ptr.ripple) * 70, 0, Math.PI * 2);
        ctx.stroke();
        if (active) ptr.ripple = Math.max(0, ptr.ripple - 0.02);
      }

      // Glass vignette.
      const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.35)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);

      raf = requestAnimationFrame(render);
    };

    const onResize = () => resize();
    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else raf = requestAnimationFrame(render);
    };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Pointer handlers.
  const pointerPos = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const onMove = (e: React.PointerEvent) => {
    const p = pointerPos(e);
    pointerRef.current.x = p.x;
    pointerRef.current.y = p.y;
    pointerRef.current.active = true;
  };
  const onLeave = () => {
    pointerRef.current.active = false;
  };
  const dropFood = (e: React.PointerEvent) => {
    const p = pointerPos(e);
    foodRef.current.push({ x: p.x, y: p.y, vy: 0, life: 1 });
    pointerRef.current.ripple = 1;
    pointerRef.current.x = p.x;
    pointerRef.current.y = p.y;
  };

  return (
    <PortalShell title="Interactive Aquarium" subtitle="a calm digital tank" accent="#5cc8ff">
      <div className="aq">
        <div className="glass aq-bar">
          <div className="aq-group">
            <button type="button" className="btn btn-sm" onClick={addFish}>+ Fish</button>
            <button type="button" className="btn btn-sm" onClick={removeFish}>− Fish</button>
            <span className="aq-count">{prefs.fishCount} fish</span>
          </div>
          <div className="aq-group">
            <label htmlFor="aq-hue">Water</label>
            <input id="aq-hue" type="range" min={160} max={280} value={prefs.waterHue} onChange={(e) => setPrefs((p) => ({ ...p, waterHue: Number(e.target.value) }))} aria-label="Water color" />
            <label htmlFor="aq-bright">Light</label>
            <input id="aq-bright" type="range" min={0.5} max={1.5} step={0.05} value={prefs.brightness} onChange={(e) => setPrefs((p) => ({ ...p, brightness: Number(e.target.value) }))} aria-label="Lighting" />
          </div>
          <div className="aq-group">
            <label className="aq-chip">
              <input type="checkbox" checked={prefs.bubbles} onChange={(e) => setPrefs((p) => ({ ...p, bubbles: e.target.checked }))} /> Bubbles
            </label>
            <button type="button" className="btn btn-sm" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>{paused ? "▶ Resume" : "⏸ Pause"}</button>
            <button type="button" className="btn btn-sm" onClick={reset}>Reset</button>
          </div>
        </div>

        <p className="aq-hint">Tap or click the water to drop food and disturb it. Fish flee the pointer and chase food.</p>

        <div className="aq-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="aq-canvas"
            onPointerMove={onMove}
            onPointerLeave={onLeave}
            onPointerDown={dropFood}
            role="img"
            aria-label={`A calm aquarium with ${prefs.fishCount} autonomously swimming fish, plants, bubbles and soft lighting.`}
            style={{ touchAction: "none" }}
          />
          {!motionEnabled && (
            <p className="aq-reduced" role="note">Motion is reduced (FX off or reduced-motion). The scene is shown static; enable effects to animate the fish.</p>
          )}
        </div>
      </div>

      <style>{`
        .aq { display: flex; flex-direction: column; gap: 12px; flex: 1; }
        .aq-bar { padding: 12px 14px; display: flex; gap: 18px; flex-wrap: wrap; align-items: center; justify-content: space-between; }
        .aq-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .aq-group label { font-size: 0.8rem; }
        .aq-group input[type="range"] { accent-color: var(--accent); max-width: 110px; }
        .aq-count { font-size: 0.85rem; color: var(--text-dim); }
        .aq-chip { display: inline-flex; align-items: center; gap: 6px; font-size: 0.82rem; cursor: pointer; }
        .aq-chip input { accent-color: var(--accent); }
        .aq-hint { font-size: 0.82rem; color: var(--text-faint); margin: 0; }
        .aq-canvas-wrap { position: relative; flex: 1; min-height: 340px; display: flex; }
        .aq-canvas { flex: 1; width: 100%; min-height: 340px; border-radius: var(--radius); border: 1px solid var(--border); display: block; box-shadow: inset 0 0 60px rgba(0,0,0,0.4); }
        .aq-reduced { position: absolute; left: 12px; bottom: 12px; margin: 0; font-size: 0.78rem; color: var(--text); background: rgba(5,6,10,0.7); padding: 8px 12px; border-radius: 10px; border: 1px solid var(--border); max-width: 60%; }
      `}</style>
    </PortalShell>
  );
}

function updateFish(
  fish: Fish,
  w: number,
  h: number,
  food: Food[],
  ptr: { x: number; y: number; active: boolean },
  t: number,
) {
  // Wander: slowly drift the heading (organic, avoids tight loops).
  fish.wanderAngle += (Math.random() - 0.5) * 0.3;
  let ax = Math.cos(fish.wanderAngle) * 0.04;
  let ay = Math.sin(fish.wanderAngle) * 0.04;

  // Seek nearest food.
  let nearest: Food | null = null;
  let nd = 1e9;
  for (const f of food) {
    const d = (f.x - fish.x) ** 2 + (f.y - fish.y) ** 2;
    if (d < nd) {
      nd = d;
      nearest = f;
    }
  }
  if (nearest && nd < 300 * 300) {
    const d = Math.sqrt(nd) || 1;
    ax += ((nearest.x - fish.x) / d) * 0.14;
    ay += ((nearest.y - fish.y) / d) * 0.14;
    if (d < fish.size) {
      nearest.life = 0; // eaten
    }
  }

  // Flee pointer.
  if (ptr.active) {
    const dx = fish.x - ptr.x;
    const dy = fish.y - ptr.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 120 * 120) {
      const d = Math.sqrt(d2) || 1;
      const force = (1 - d / 120) * 0.5;
      ax += (dx / d) * force;
      ay += (dy / d) * force;
    }
  }

  // Wall avoidance (soft margins).
  const m = 60;
  if (fish.x < m) ax += (1 - fish.x / m) * 0.2;
  if (fish.x > w - m) ax -= (1 - (w - fish.x) / m) * 0.2;
  if (fish.y < m) ay += (1 - fish.y / m) * 0.2;
  if (fish.y > h - m - 24) ay -= (1 - (h - 24 - fish.y) / m) * 0.2;

  fish.vx += ax;
  fish.vy += ay;

  // Vertical wobble for life-like motion.
  fish.wobble += 0.1;
  fish.vy += Math.sin(fish.wobble) * 0.02;

  // Clamp speed.
  const sp = Math.hypot(fish.vx, fish.vy);
  const max = fish.speed * 2.2;
  if (sp > max) {
    fish.vx = (fish.vx / sp) * max;
    fish.vy = (fish.vy / sp) * max;
  }
  const min = fish.speed * 0.5;
  if (sp < min && sp > 0) {
    fish.vx = (fish.vx / sp) * min;
    fish.vy = (fish.vy / sp) * min;
  }

  fish.x += fish.vx;
  fish.y += fish.vy;

  // Hard clamp inside tank.
  fish.x = Math.max(6, Math.min(w - 6, fish.x));
  fish.y = Math.max(6, Math.min(h - 26, fish.y));
  void t;
}

function drawFish(ctx: CanvasRenderingContext2D, fish: Fish, brightness: number) {
  const angle = Math.atan2(fish.vy, fish.vx);
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate(angle);
  const s = fish.size;
  const light = Math.min(70, 55 * brightness);
  // Body.
  ctx.fillStyle = `hsl(${fish.hue}, 70%, ${light}%)`;
  ctx.shadowBlur = 12;
  ctx.shadowColor = `hsl(${fish.hue}, 80%, 60%)`;
  ctx.beginPath();
  ctx.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail (waves).
  ctx.shadowBlur = 0;
  const wag = Math.sin(fish.wobble) * 0.5;
  ctx.beginPath();
  ctx.moveTo(-s * 0.8, 0);
  ctx.lineTo(-s * 1.5, -s * 0.5 + wag * s);
  ctx.lineTo(-s * 1.5, s * 0.5 + wag * s);
  ctx.closePath();
  ctx.fill();
  // Eye.
  ctx.fillStyle = "#05060a";
  ctx.beginPath();
  ctx.arc(s * 0.5, -s * 0.12, s * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
