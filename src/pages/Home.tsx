import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { PORTALS } from "../portals";
import { PortalTile } from "../components/PortalTile";
import { Controls } from "../components/Controls";
import { Particles } from "../components/Particles";
import { useSettings } from "../lib/settings";

/**
 * The hub homepage: a 3×3 grid of nine portals with the global controls.
 * Number keys 1–9 open the corresponding portal.
 */
export default function Home() {
  const navigate = useNavigate();
  const { playSound } = useSettings();

  useEffect(() => {
    document.title = "Nine Portals";
  }, []);

  // Number keys 1–9 open portals (ignored while typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 9) {
        const portal = PORTALS[n - 1];
        if (!portal) return;
        playSound("open");
        if (portal.external) window.open(portal.href, "_blank", "noopener,noreferrer");
        else navigate(portal.href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, playSound]);

  return (
    <div className="home">
      <a href="#grid" className="skip-link">
        Skip to portals
      </a>
      <Particles />
      <div className="home-controls">
        <Controls />
      </div>

      <main className="home-inner">
        <header className="home-header">
          <h1 className="home-title">
            Nine <span className="glow">Portals</span>
          </h1>
          <p className="home-subtitle">creative playground</p>
        </header>

        <section id="grid" className="grid" aria-label="Portal grid">
          {PORTALS.map((p) => (
            <PortalTile key={p.id} portal={p} />
          ))}
        </section>

        <footer className="home-footer">
          <span className="chip">↗ opens external site</span>
          <span className="home-hint">Tip: press keys 1–9 to open a portal</span>
        </footer>
      </main>

      <style>{`
        .home { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; min-height: 100dvh; }
        .home-controls {
          position: fixed; top: max(16px, env(safe-area-inset-top)); right: clamp(14px, 3vw, 28px); z-index: 50;
        }
        .home-inner {
          flex: 1; width: 100%; max-width: 1080px; margin: 0 auto;
          display: flex; flex-direction: column; justify-content: center; gap: clamp(22px, 4vh, 40px);
          padding: clamp(72px, 10vh, 110px) clamp(16px, 4vw, 32px) clamp(28px, 5vh, 48px);
        }
        .home-header { text-align: center; }
        .home-title {
          font-size: clamp(2.4rem, 8vw, 4.2rem); font-weight: 750; letter-spacing: -0.03em; line-height: 1;
        }
        .home-title .glow {
          background: linear-gradient(120deg, var(--cyan), var(--violet) 60%, var(--magenta));
          -webkit-background-clip: text; background-clip: text; color: transparent;
          filter: drop-shadow(0 0 28px rgba(124,92,255,0.35));
        }
        .home-subtitle {
          margin-top: 12px; color: var(--text-dim); font-size: clamp(0.9rem, 2vw, 1.05rem);
          letter-spacing: 0.28em; text-transform: uppercase; font-weight: 500;
        }
        .grid {
          display: grid; grid-template-columns: repeat(3, 1fr); gap: clamp(12px, 1.6vw, 18px);
        }
        .home-footer {
          display: flex; align-items: center; justify-content: center; gap: 16px; flex-wrap: wrap;
          color: var(--text-faint); font-size: 0.8rem;
        }
        .home-hint { color: var(--text-faint); }

        @media (max-width: 720px) {
          .grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 440px) {
          .grid { grid-template-columns: 1fr; }
          .home-inner { padding-top: 84px; }
        }
      `}</style>
    </div>
  );
}
