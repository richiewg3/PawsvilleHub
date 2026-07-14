import { useRef, useState } from "react";
import { PortalShell } from "../components/PortalShell";
import { useSettings } from "../lib/settings";

type Result = "none" | "yay" | "ha";

/**
 * A deliberately tiny joke quiz. One question, two buttons.
 * NO → confetti + "YAY!". YES → "HA!". Nothing more.
 */
export default function Idiot() {
  const { playSound, motionEnabled } = useSettings();
  const [result, setResult] = useState<Result>("none");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const onNo = () => {
    setResult("yay");
    playSound("yay");
    if (motionEnabled) fireConfetti(canvasRef.current);
  };
  const onYes = () => {
    setResult("ha");
    playSound("ha");
  };
  const reset = () => setResult("none");

  return (
    <PortalShell title="Are You an Idiot?" subtitle="a tiny quiz" accent="#ff6b6b">
      <div className="idiot">
        <canvas ref={canvasRef} className="confetti" aria-hidden />
        <div className="glass idiot-card">
          {result === "none" && (
            <>
              <h2 className="idiot-q">ARE YOU AN IDIOT?</h2>
              <div className="idiot-buttons">
                <button type="button" className="btn idiot-btn yes" onClick={onYes}>
                  YES
                </button>
                <button type="button" className="btn idiot-btn no" onClick={onNo}>
                  NO
                </button>
              </div>
            </>
          )}

          {result !== "none" && (
            <div className="idiot-result" role="status" aria-live="assertive">
              <p className={`idiot-verdict ${result}`}>{result === "yay" ? "YAY!" : "HA!"}</p>
              <button type="button" className="btn btn-sm" onClick={reset}>
                ↺ Reset
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .idiot { position: relative; flex: 1; display: grid; place-items: center; min-height: 60vh; }
        .confetti { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 5; }
        .idiot-card {
          position: relative; z-index: 2; padding: clamp(28px, 6vw, 56px); text-align: center;
          display: flex; flex-direction: column; gap: 28px; min-width: min(420px, 90vw);
        }
        .idiot-q { font-size: clamp(1.4rem, 5vw, 2.2rem); letter-spacing: 0.02em; }
        .idiot-buttons { display: flex; gap: 16px; justify-content: center; }
        .idiot-btn { font-size: 1.3rem; font-weight: 700; padding: 16px 40px; min-width: 120px; letter-spacing: 0.05em; }
        .idiot-btn.no { border-color: color-mix(in srgb, #8affc1 60%, transparent); background: color-mix(in srgb, #8affc1 14%, transparent); }
        .idiot-btn.yes { border-color: color-mix(in srgb, #ff6b6b 60%, transparent); background: color-mix(in srgb, #ff6b6b 14%, transparent); }
        .idiot-verdict { font-size: clamp(3rem, 14vw, 6rem); font-weight: 800; margin: 0 0 12px; line-height: 1; }
        .idiot-verdict.yay { background: linear-gradient(120deg, #8affc1, #7ef9ff, #ff9ff3); -webkit-background-clip: text; background-clip: text; color: transparent; }
        .idiot-verdict.ha { color: #ff6b6b; }
        .idiot-result { display: flex; flex-direction: column; align-items: center; gap: 8px; }
      `}</style>
    </PortalShell>
  );
}

/**
 * Confetti drawn on a canvas above the card. Kept short and it never covers the
 * result text (the result sits in a higher z-index card; confetti is pointer-none).
 */
function fireConfetti(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = rect.width;
  const H = rect.height;

  const colors = ["#7ef9ff", "#8affc1", "#ff9ff3", "#ffd166", "#7c5cff", "#ff6b6b"];
  const pieces = Array.from({ length: 140 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * 80,
    y: H / 2,
    vx: (Math.random() - 0.5) * 9,
    vy: -Math.random() * 11 - 4,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    w: Math.random() * 8 + 4,
    h: Math.random() * 5 + 3,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 1,
  }));

  let raf = 0;
  const start = performance.now();
  const draw = (t: number) => {
    const elapsed = t - start;
    ctx.clearRect(0, 0, W, H);
    let alive = false;
    for (const p of pieces) {
      p.vy += 0.28; // gravity
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life = Math.max(0, 1 - elapsed / 2600);
      if (p.life > 0 && p.y < H + 20) alive = true;
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (alive && elapsed < 3000) {
      raf = requestAnimationFrame(draw);
    } else {
      ctx.clearRect(0, 0, W, H);
    }
  };
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(draw);
}
