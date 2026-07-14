/**
 * Portal icons rendered as inline SVG.
 *
 * These are the built-in, always-available icons (no binary asset files
 * required, so nothing can "go missing"). Each uses currentColor so it picks
 * up the tile accent, and each has a distinct glyph. To swap in custom
 * character artwork, replace the returned SVG with an <img> (see README).
 */

const base = {
  width: "100%",
  height: "100%",
  viewBox: "0 0 48 48",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
};

export function CrossWindowIcon() {
  return (
    <svg {...base}>
      <rect x="5" y="8" width="17" height="14" rx="2" />
      <rect x="26" y="20" width="17" height="14" rx="2" />
      <circle cx="13.5" cy="15" r="2.5" fill="currentColor" stroke="none" />
      <circle cx="34.5" cy="27" r="2.5" fill="currentColor" stroke="none" />
      <path d="M16 15 L31 27" strokeDasharray="2 3" opacity="0.7" />
    </svg>
  );
}

export function LifeIcon() {
  return (
    <svg {...base}>
      <rect x="7" y="7" width="34" height="34" rx="3" opacity="0.5" />
      <rect x="14" y="14" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
      <rect x="28" y="14" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
      <rect x="21" y="21" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
      <rect x="14" y="28" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
      <rect x="28" y="28" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function AquariumIcon() {
  return (
    <svg {...base}>
      <rect x="5" y="10" width="38" height="28" rx="4" />
      <path d="M30 24c-3-4-9-4-12 0 3 4 9 4 12 0Z" fill="currentColor" stroke="none" />
      <path d="M30 24l5-3v6l-5-3Z" fill="currentColor" stroke="none" />
      <circle cx="14" cy="18" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="17" cy="14" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WorldIcon() {
  return (
    <svg {...base}>
      <path d="M7 30c4-2 6-8 11-7s6 5 11 4 7-6 12-4" />
      <path d="M6 22l6-6 5 4 6-8 7 7 5-4 7 6" opacity="0.7" />
      <circle cx="24" cy="24" r="19" opacity="0.35" />
    </svg>
  );
}

export function FindReplaceIcon() {
  return (
    <svg {...base}>
      <circle cx="19" cy="19" r="9" />
      <path d="M26 26l9 9" />
      <path d="M33 12h6v6" opacity="0.8" />
      <path d="M39 12l-8 8" opacity="0.8" />
    </svg>
  );
}

export function PaletteIcon() {
  return (
    <svg {...base}>
      <path d="M24 6C13 6 6 13 6 23c0 8 6 12 12 12 3 0 3-2 3-4s2-3 4-3h4c5 0 9-3 9-9C42 12 34 6 24 6Z" />
      <circle cx="16" cy="19" r="2" fill="currentColor" stroke="none" />
      <circle cx="24" cy="15" r="2" fill="currentColor" stroke="none" />
      <circle cx="32" cy="19" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SlicerIcon() {
  return (
    <svg {...base}>
      <rect x="8" y="8" width="32" height="32" rx="3" />
      <path d="M24 8v32M8 24h32" strokeDasharray="3 3" opacity="0.8" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="36" cy="36" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CasinoIcon() {
  return (
    <svg {...base}>
      <rect x="9" y="9" width="30" height="30" rx="5" />
      <circle cx="17" cy="17" r="2" fill="currentColor" stroke="none" />
      <circle cx="31" cy="17" r="2" fill="currentColor" stroke="none" />
      <circle cx="24" cy="24" r="2" fill="currentColor" stroke="none" />
      <circle cx="17" cy="31" r="2" fill="currentColor" stroke="none" />
      <circle cx="31" cy="31" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IdiotIcon() {
  return (
    <svg {...base}>
      <circle cx="24" cy="24" r="17" />
      <path d="M18 20c1-2 4-2 5 0" />
      <path d="M25 20c1-2 4-2 5 0" />
      <path d="M18 31c3-3 9-3 12 0" />
    </svg>
  );
}
