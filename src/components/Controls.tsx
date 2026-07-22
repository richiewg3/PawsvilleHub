import { useEffect, useRef, useState } from "react";
import { useSettings } from "../lib/settings";

/**
 * Compact global control cluster: Music, FX, Theme. Rendered top-right on every
 * page. Opens a small popover with the detailed toggles + volume.
 */
export function Controls() {
  const s = useSettings();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="controls" ref={rootRef}>
      <div className="controls-quick">
        <button
          type="button"
          className="btn btn-sm icon-btn"
          aria-pressed={s.music}
          aria-label={s.music ? "Turn music off" : "Turn music on"}
          title={s.music ? "Music on" : "Music off"}
          onClick={() => s.setMusic(!s.music)}
        >
          {s.music ? "♪" : "♪̸"}
          <span className="visually-hidden">Music {s.music ? "on" : "off"}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm icon-btn"
          aria-pressed={s.fx}
          aria-label={s.fx ? "Turn visual effects off" : "Turn visual effects on"}
          title={s.fx ? "Effects on" : "Effects off"}
          onClick={() => s.setFx(!s.fx)}
        >
          {s.fx ? "✦" : "✧"}
          <span className="visually-hidden">Effects {s.fx ? "on" : "off"}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm icon-btn"
          aria-label={`Switch theme (currently ${s.theme === "dark-glass" ? "Dark Glass" : "Wireframe"})`}
          title={`Theme: ${s.theme === "dark-glass" ? "Dark Glass" : "Wireframe"}`}
          onClick={s.toggleTheme}
        >
          {s.theme === "dark-glass" ? "◑" : "◐"}
          <span className="visually-hidden">Theme {s.theme}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm icon-btn"
          aria-expanded={open}
          aria-label="More settings"
          title="Settings"
          onClick={() => setOpen((o) => !o)}
        >
          ⚙
        </button>
      </div>

      {open && (
        <div className="glass controls-panel" role="dialog" aria-label="Settings">
          <div className="ctrl-row">
            <label htmlFor="music-toggle">Music</label>
            <button
              id="music-toggle"
              type="button"
              role="switch"
              aria-checked={s.music}
              className={`switch ${s.music ? "on" : ""}`}
              onClick={() => s.setMusic(!s.music)}
            >
              <span className="knob" />
            </button>
          </div>
          <div className="ctrl-row">
            <label htmlFor="vol">Volume</label>
            <input
              id="vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.volume}
              onChange={(e) => s.setVolume(Number(e.target.value))}
              aria-label="Music and sound volume"
            />
          </div>
          <div className="ctrl-row">
            <label htmlFor="fx-toggle">Visual FX</label>
            <button
              id="fx-toggle"
              type="button"
              role="switch"
              aria-checked={s.fx}
              className={`switch ${s.fx ? "on" : ""}`}
              onClick={() => s.setFx(!s.fx)}
            >
              <span className="knob" />
            </button>
          </div>
          <div className="ctrl-row">
            <label>Theme</label>
            <div className="seg" role="group" aria-label="Theme">
              <button
                type="button"
                className={s.theme === "dark-glass" ? "active" : ""}
                aria-pressed={s.theme === "dark-glass"}
                onClick={() => s.setTheme("dark-glass")}
              >
                Dark Glass
              </button>
              <button
                type="button"
                className={s.theme === "wireframe" ? "active" : ""}
                aria-pressed={s.theme === "wireframe"}
                onClick={() => s.setTheme("wireframe")}
              >
                Wireframe
              </button>
            </div>
          </div>
          <p className="ctrl-note">Audio is off by default and never autoplays. Settings are saved on this device.</p>
        </div>
      )}

      <style>{`
        .controls { position: relative; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
        .controls-quick { display: flex; gap: 6px; }
        .icon-btn { min-width: 40px; padding-left: 0; padding-right: 0; font-size: 1rem; }
        .controls-panel {
          position: absolute; top: calc(100% + 8px); right: 0; width: 260px;
          padding: 16px; z-index: 60; display: flex; flex-direction: column; gap: 14px;
          box-shadow: 0 20px 60px -20px rgba(0,0,0,0.8);
        }
        .ctrl-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .ctrl-row input[type="range"] { flex: 1; max-width: 150px; accent-color: var(--cyan); }
        .switch {
          width: 46px; height: 26px; border-radius: 999px; position: relative;
          border: 1px solid var(--border); background: rgba(0,0,0,0.3); cursor: pointer;
          transition: background 0.2s ease, border-color 0.2s ease; padding: 0;
        }
        .switch.on { background: color-mix(in srgb, var(--cyan) 40%, transparent); border-color: var(--cyan); }
        .switch .knob {
          position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%;
          background: var(--text); transition: transform 0.2s ease;
        }
        .switch.on .knob { transform: translateX(20px); }
        .seg { display: flex; border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
        .seg button {
          padding: 6px 10px; background: transparent; border: none; color: var(--text-dim);
          cursor: pointer; font-size: 0.82rem;
        }
        .seg button.active { background: color-mix(in srgb, var(--cyan) 20%, transparent); color: var(--text); }
        .ctrl-note { font-size: 0.72rem; color: var(--text-faint); margin: 0; line-height: 1.4; }
      `}</style>
    </div>
  );
}
