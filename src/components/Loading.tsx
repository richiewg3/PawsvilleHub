export function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        flex: 1,
        display: "grid",
        placeItems: "center",
        minHeight: "60vh",
        color: "var(--text-dim)",
        gap: 16,
      }}
    >
      <div className="loading-ring" aria-hidden />
      <span>Loading…</span>
      <style>{`
        .loading-ring {
          width: 46px; height: 46px; border-radius: 50%;
          border: 3px solid rgba(140,170,255,0.15);
          border-top-color: var(--cyan);
          animation: spin 0.9s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
