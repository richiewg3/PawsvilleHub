import { useEffect, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Controls } from "./Controls";
import { Particles } from "./Particles";

interface PortalShellProps {
  title: string;
  /** Short accessible description of the experience. */
  subtitle?: string;
  accent?: string;
  children: ReactNode;
  /** Optional extra controls rendered in the header (e.g. per-page actions). */
  headerExtra?: ReactNode;
  /** When true, Escape returns to the hub. Disabled for pages with their own
   * Escape semantics or focused form editing that shouldn't be interrupted. */
  escapeToHub?: boolean;
  /** Set document title. */
  documentTitle?: string;
}

/**
 * Consistent visual shell for every internal portal page: atmospheric
 * background, a header with "back to hub", page title, and the global controls.
 */
export function PortalShell({
  title,
  subtitle,
  accent,
  children,
  headerExtra,
  escapeToHub = true,
  documentTitle,
}: PortalShellProps) {
  const navigate = useNavigate();

  useEffect(() => {
    const prev = document.title;
    document.title = `${documentTitle ?? title} · Nine Portals`;
    return () => {
      document.title = prev;
    };
  }, [title, documentTitle]);

  useEffect(() => {
    if (!escapeToHub) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const el = document.activeElement as HTMLElement | null;
      // Don't hijack Escape while editing a form field.
      const tag = el?.tagName;
      const editing =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable;
      if (editing) return;
      navigate("/");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [escapeToHub, navigate]);

  return (
    <div className="shell" style={accent ? ({ ["--accent" as string]: accent } as React.CSSProperties) : undefined}>
      <a href="#portal-main" className="skip-link">
        Skip to content
      </a>
      <Particles />
      <header className="shell-header">
        <div className="shell-header-left">
          <Link to="/" className="btn btn-sm hub-link" aria-label="Return to the hub">
            <span aria-hidden>←</span> Hub
          </Link>
          <h1 className="shell-title">
            {title}
            {subtitle && <span className="shell-subtitle">{subtitle}</span>}
          </h1>
        </div>
        <div className="shell-header-right">
          {headerExtra}
          <Controls />
        </div>
      </header>
      <main id="portal-main" className="shell-main">
        {children}
      </main>

      <style>{`
        .shell { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; min-height: 100dvh; }
        .shell-header {
          position: relative; z-index: 40; display: flex; align-items: center; justify-content: space-between;
          gap: 16px; padding: 14px clamp(14px, 3vw, 28px);
          padding-top: max(14px, env(safe-area-inset-top));
          border-bottom: 1px solid var(--border);
          background: linear-gradient(180deg, rgba(5,6,10,0.7), rgba(5,6,10,0.25));
          backdrop-filter: blur(10px);
        }
        .shell-header-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .shell-header-right { display: flex; align-items: center; gap: 12px; }
        .hub-link { flex-shrink: 0; }
        .shell-title {
          font-size: clamp(1rem, 2.4vw, 1.3rem); display: flex; flex-direction: column;
          line-height: 1.15; min-width: 0;
        }
        .shell-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .shell-subtitle { font-size: 0.72rem; color: var(--text-faint); font-weight: 400; white-space: nowrap; }
        .shell-main {
          position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column;
          padding: clamp(14px, 3vw, 28px);
          padding-bottom: max(clamp(14px, 3vw, 28px), env(safe-area-inset-bottom));
          width: 100%; max-width: 1400px; margin: 0 auto;
        }
        @media (max-width: 560px) {
          .shell-subtitle { display: none; }
        }
      `}</style>
    </div>
  );
}
