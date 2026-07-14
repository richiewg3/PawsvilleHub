import { useEffect, useRef } from "react";
import { useSettings } from "../lib/settings";

/**
 * Sparse atmospheric particle field on a full-viewport canvas.
 * - Only animates when FX/motion is enabled.
 * - Pauses when the tab is hidden.
 * - Scales particle count down on small screens / low-core devices.
 */
export function Particles() {
  const { motionEnabled } = useSettings();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !motionEnabled) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const cores = (navigator.hardwareConcurrency as number | undefined) ?? 4;
    let count = 44;

    interface P {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      hue: number;
      a: number;
    }
    let parts: P[] = [];

    const hues = [190, 260, 210, 320];

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = width + "px";
      canvas!.style.height = height + "px";
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const area = width * height;
      count = Math.max(18, Math.min(56, Math.round(area / 26000)));
      if (cores <= 4 || width < 640) count = Math.round(count * 0.6);
      init();
    }

    function init() {
      parts = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.15,
        vy: (Math.random() - 0.5) * 0.15 - 0.05,
        r: Math.random() * 1.8 + 0.4,
        hue: hues[Math.floor(Math.random() * hues.length)],
        a: Math.random() * 0.4 + 0.1,
      }));
    }

    function frame() {
      ctx!.clearRect(0, 0, width, height);
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
        if (p.y < -10) p.y = height + 10;
        if (p.y > height + 10) p.y = -10;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx!.fillStyle = `hsla(${p.hue}, 90%, 70%, ${p.a})`;
        ctx!.shadowBlur = 8;
        ctx!.shadowColor = `hsla(${p.hue}, 90%, 65%, ${p.a})`;
        ctx!.fill();
      }
      raf = requestAnimationFrame(frame);
    }

    function start() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(raf);
    }

    const onVis = () => (document.hidden ? stop() : start());

    resize();
    start();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [motionEnabled]);

  if (!motionEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
      }}
    />
  );
}
