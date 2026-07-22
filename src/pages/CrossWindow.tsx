import { useEffect, useRef, useState } from "react";
import { PortalShell } from "../components/PortalShell";

/**
 * Cross-Window Trick — separate browser windows appear to share one continuous
 * visual space. Each window reports its on-screen position to a shared channel
 * (localStorage + BroadcastChannel). A glowing orb orbits a world-space point;
 * every window renders the SAME world coordinates offset by its own screen
 * position, so the orb and its links appear to move between windows.
 */

const CHANNEL = "nineportals:crosswindow";
const STALE_MS = 1500;

interface WinInfo {
  id: string;
  x: number; // screenX
  y: number; // screenY
  w: number;
  h: number;
  t: number; // last heartbeat
}

export default function CrossWindow() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [count, setCount] = useState(1);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(matchesMobile());
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const myId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    let bc: BroadcastChannel | null = null;
    try {
      bc = "BroadcastChannel" in window ? new BroadcastChannel(CHANNEL) : null;
    } catch {
      bc = null;
    }

    const readAll = (): Record<string, WinInfo> => {
      try {
        const raw = localStorage.getItem(CHANNEL);
        return raw ? (JSON.parse(raw) as Record<string, WinInfo>) : {};
      } catch {
        return {};
      }
    };
    const writeAll = (map: Record<string, WinInfo>) => {
      try {
        localStorage.setItem(CHANNEL, JSON.stringify(map));
      } catch {
        /* ignore */
      }
    };

    const heartbeat = () => {
      const map = readAll();
      map[myId] = {
        id: myId,
        x: window.screenX,
        y: window.screenY,
        w: window.innerWidth,
        h: window.innerHeight,
        t: Date.now(),
      };
      // Prune stale windows (closed or crashed).
      const now = Date.now();
      for (const k of Object.keys(map)) {
        if (now - map[k].t > STALE_MS) delete map[k];
      }
      writeAll(map);
      bc?.postMessage({ type: "ping", id: myId });
      return map;
    };

    let raf = 0;
    const startTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let lastBeat = 0;
    const frame = (t: number) => {
      // Heartbeat ~10x/sec.
      if (t - lastBeat > 100) {
        lastBeat = t;
        const map = heartbeat();
        setCount(Object.keys(map).length);
      }

      const map = readAll();
      const wins = Object.values(map);
      const n = Math.max(1, wins.length);

      // World-space anchor: average center of all windows (in screen coords).
      let acx = 0;
      let acy = 0;
      for (const wnd of wins) {
        acx += wnd.x + wnd.w / 2;
        acy += wnd.y + wnd.h / 2;
      }
      acx = wins.length ? acx / wins.length : window.screenX + window.innerWidth / 2;
      acy = wins.length ? acy / wins.length : window.screenY + window.innerHeight / 2;

      // Orbiting orb in world (screen) space.
      const elapsed = (t - startTime) / 1000;
      const orbit = 140 + 60 * Math.sin(elapsed * 0.4);
      const orbX = acx + Math.cos(elapsed * 0.7) * orbit;
      const orbY = acy + Math.sin(elapsed * 0.9) * orbit * 0.7;

      // Convert world → this window's local canvas coords.
      const toLocalX = (wx: number) => wx - window.screenX;
      const toLocalY = (wy: number) => wy - window.screenY;

      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      ctx.clearRect(0, 0, W, H);

      // Connections from each window center to the orb.
      const lx = toLocalX(orbX);
      const ly = toLocalY(orbY);
      for (const wnd of wins) {
        const cx = toLocalX(wnd.x + wnd.w / 2);
        const cy = toLocalY(wnd.y + wnd.h / 2);
        const grad = ctx.createLinearGradient(cx, cy, lx, ly);
        grad.addColorStop(0, "rgba(124,92,255,0.05)");
        grad.addColorStop(1, "rgba(126,249,255,0.5)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(lx, ly);
        ctx.stroke();

        // Window center marker.
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fillStyle = wnd.id === myId ? "rgba(126,249,255,0.9)" : "rgba(124,92,255,0.7)";
        ctx.fill();
      }

      // The shared orb.
      const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 46);
      glow.addColorStop(0, "rgba(126,249,255,0.95)");
      glow.addColorStop(0.4, "rgba(124,92,255,0.7)");
      glow.addColorStop(1, "rgba(124,92,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx, ly, 14, 0, Math.PI * 2);
      ctx.fillStyle = "#eafcff";
      ctx.fill();

      // Hint label centered.
      ctx.fillStyle = "rgba(154,166,199,0.5)";
      ctx.font = "13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`window ${wins.findIndex((w) => w.id === myId) + 1} of ${n}`, W / 2, H - 18);

      raf = requestAnimationFrame(frame);
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === CHANNEL) setCount(Object.keys(readAll()).length);
    };
    const onUnload = () => {
      const map = readAll();
      delete map[myId];
      writeAll(map);
    };

    heartbeat();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    window.addEventListener("storage", onStorage);
    window.addEventListener("beforeunload", onUnload);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("beforeunload", onUnload);
      onUnload();
      bc?.close();
    };
  }, []);

  const openWindow = () => {
    const features = "width=520,height=420,menubar=no,toolbar=no,location=no,status=no";
    const w = window.open(window.location.href, "_blank", features);
    if (!w) {
      setPopupBlocked(true);
    } else {
      setPopupBlocked(false);
    }
  };

  const reset = () => {
    try {
      localStorage.removeItem(CHANNEL);
    } catch {
      /* ignore */
    }
    setCount(1);
  };

  return (
    <PortalShell title="Cross-Window Trick" subtitle="shared space across windows" accent="#7ef9ff">
      <div className="cw">
        <div className="glass cw-info">
          <p className="cw-lead">
            Open a second window and drag it beside this one. A glowing orb orbits a point shared by every connected
            window — each window shows the <em>same</em> world position, so the orb appears to travel between them.
          </p>
          <div className="cw-controls">
            <button type="button" className="btn primary" onClick={openWindow}>
              Open another window
            </button>
            <button type="button" className="btn" onClick={reset}>
              Reset
            </button>
            <span className="cw-count" role="status" aria-live="polite">
              <strong>{count}</strong> window{count === 1 ? "" : "s"} connected
            </span>
          </div>

          {popupBlocked && (
            <p className="cw-warn" role="alert">
              ⚠ Your browser blocked the popup. Allow popups for this site, then click “Open another window” again.
            </p>
          )}

          {isMobile && (
            <p className="cw-note">
              📱 This trick relies on multiple desktop browser windows placed side by side, which mobile browsers don't
              support. You can still watch the orb orbit here, but open it on a desktop to see the full multi-window
              effect.
            </p>
          )}
          {count === 1 && !isMobile && (
            <p className="cw-note">Tip: after opening a window, move it around — the orb reacts to each window's screen position.</p>
          )}
        </div>

        <canvas ref={canvasRef} className="cw-canvas" role="img" aria-label="Animated orb shared across connected browser windows" />
      </div>

      <style>{`
        .cw { display: flex; flex-direction: column; gap: 16px; flex: 1; }
        .cw-info { padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; }
        .cw-lead { margin: 0; color: var(--text-dim); max-width: 70ch; line-height: 1.6; }
        .cw-lead em { color: var(--cyan); font-style: normal; }
        .cw-controls { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .cw-count { color: var(--text-dim); }
        .cw-count strong { color: var(--text); font-size: 1.1rem; }
        .cw-warn { margin: 0; color: #ffd166; font-size: 0.9rem; }
        .cw-note { margin: 0; color: var(--text-faint); font-size: 0.85rem; line-height: 1.5; }
        .cw-canvas {
          flex: 1; min-height: 360px; width: 100%; border-radius: var(--radius);
          border: 1px solid var(--border);
          background: radial-gradient(120% 120% at 50% 30%, rgba(20,24,40,0.5), rgba(5,6,10,0.7));
        }
      `}</style>
    </PortalShell>
  );
}

function matchesMobile(): boolean {
  if (typeof window === "undefined") return false;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  const small = window.innerWidth < 720;
  return Boolean(coarse && small);
}
