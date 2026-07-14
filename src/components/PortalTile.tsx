import { useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { Portal } from "../portals";
import { useSettings } from "../lib/settings";

/**
 * A single portal tile. Internal portals navigate via the router; external
 * portals open in a new tab (announced as external). Clicking triggers a brief
 * icon reaction + optional sound, then navigates without a noticeable delay.
 */
export function PortalTile({ portal }: { portal: Portal }) {
  const navigate = useNavigate();
  const { playSound } = useSettings();
  const [reacting, setReacting] = useState(false);

  const activate = () => {
    playSound("open");
    setReacting(true);
    if (portal.external) {
      window.open(portal.href, "_blank", "noopener,noreferrer");
      window.setTimeout(() => setReacting(false), 260);
    } else {
      // Brief reaction, then navigate. Kept short so it never blocks the user.
      window.setTimeout(() => navigate(portal.href), 110);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activate();
    }
  };

  return (
    <button
      type="button"
      className={`tile ${reacting ? "reacting" : ""}`}
      style={{ ["--accent" as string]: portal.accent } as React.CSSProperties}
      onClick={activate}
      onKeyDown={onKeyDown}
      onMouseEnter={() => playSound("hover")}
      aria-label={
        portal.external
          ? `${portal.title}. ${portal.description} Opens in a new tab (external site).`
          : `${portal.title}. ${portal.description}`
      }
    >
      <span className="tile-index" aria-hidden>
        {portal.index}
      </span>
      {portal.external && (
        <span className="tile-ext" aria-hidden title="External site">
          ↗
        </span>
      )}
      <span className="tile-icon" aria-hidden>
        {portal.icon}
      </span>
      <span className="tile-body">
        <span className="tile-title">
          {portal.title}
          {portal.external && <span className="visually-hidden"> (external site, opens in new tab)</span>}
        </span>
        <span className="tile-desc">{portal.description}</span>
      </span>

      <style>{`
        .tile {
          position: relative; text-align: left; cursor: pointer;
          display: flex; flex-direction: column; gap: 12px;
          padding: 20px; border-radius: var(--radius);
          border: 1px solid var(--border);
          background:
            linear-gradient(160deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01)),
            var(--panel);
          backdrop-filter: blur(14px) saturate(1.15);
          -webkit-backdrop-filter: blur(14px) saturate(1.15);
          color: var(--text);
          transition: transform 0.18s cubic-bezier(.2,.8,.2,1), border-color 0.18s ease, box-shadow 0.25s ease, background 0.2s ease;
          overflow: hidden; min-height: 150px; isolation: isolate;
        }
        .tile::before {
          content: ""; position: absolute; inset: 0; z-index: -1; opacity: 0;
          background: radial-gradient(120% 120% at 50% 0%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 65%);
          transition: opacity 0.25s ease;
        }
        .tile:hover, .tile:focus-visible { transform: translateY(-4px); border-color: color-mix(in srgb, var(--accent) 55%, transparent); box-shadow: 0 18px 50px -22px var(--accent), 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent) inset; }
        .tile:hover::before, .tile:focus-visible::before { opacity: 1; }
        .tile:active { transform: translateY(-1px) scale(0.99); }
        .tile-icon {
          width: 46px; height: 46px; color: var(--accent);
          filter: drop-shadow(0 0 10px color-mix(in srgb, var(--accent) 55%, transparent));
          transition: transform 0.2s ease;
        }
        .tile:hover .tile-icon { transform: scale(1.06) rotate(-2deg); }
        .tile.reacting .tile-icon { animation: tile-react 0.32s cubic-bezier(.36,.07,.19,.97); }
        @keyframes tile-react {
          0% { transform: scale(1); }
          30% { transform: scale(0.82) translateY(3px); }
          60% { transform: scale(1.12) translateY(-4px); }
          100% { transform: scale(1); }
        }
        .tile.reacting { box-shadow: 0 0 60px -12px var(--accent); }
        .tile-index {
          position: absolute; top: 14px; right: 16px; font-size: 0.8rem; font-weight: 700;
          color: var(--text-faint); font-family: var(--mono);
        }
        .tile-ext { position: absolute; top: 32px; right: 16px; font-size: 0.85rem; color: var(--accent); }
        .tile-body { display: flex; flex-direction: column; gap: 5px; }
        .tile-title { font-weight: 650; font-size: 1.02rem; letter-spacing: -0.01em; }
        .tile-desc { font-size: 0.82rem; color: var(--text-dim); line-height: 1.4; }

        :root[data-theme="wireframe"] .tile { backdrop-filter: none; -webkit-backdrop-filter: none; background: rgba(8,11,20,0.5); }
        :root[data-fx="off"] .tile { transition: border-color 0.15s ease; }
        :root[data-fx="off"] .tile:hover { transform: none; }
        :root[data-fx="off"] .tile.reacting .tile-icon { animation: none; }

        @media (prefers-reduced-motion: reduce) {
          .tile, .tile-icon { transition: border-color 0.15s ease; }
          .tile:hover, .tile:focus-visible { transform: none; }
          .tile.reacting .tile-icon { animation: none; }
        }
      `}</style>
    </button>
  );
}
