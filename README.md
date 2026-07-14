# Nine Portals

A polished, neon-glass **personal web hub** — a single launch point for tools and
interactive browser experiences. The homepage presents nine portal tiles in a 3×3
grid; seven open interactive pages built into the site, and two open existing
external apps in a new tab.

> Minimal futuristic neon glass · dark near-black background · frosted panels ·
> soft cyan / violet / blue / magenta lighting · restrained motion.

---

## The nine portals

| # | Portal | Type | Destination |
|---|--------|------|-------------|
| 1 | Cross-Window Trick | internal | `/cross-window` |
| 2 | Conway's Game of Life | internal | `/game-of-life` |
| 3 | Interactive Aquarium | internal | `/aquarium` |
| 4 | Procedural World Generator | internal | `/world-generator` |
| 5 | Find & Replace | internal | `/find-replace` |
| 6 | Palette Detective | **external** | https://le-tspa-rt-y.vercel.app/ |
| 7 | Auto Image Slicer Ultra | **external** | https://auto-image-slicer-ultra.vercel.app/ |
| 8 | Daily Casino Rewards Tracker | internal | `/casino-tracker` |
| 9 | Are You an Idiot? | internal | `/idiot` |

---

## Tech stack & why

- **Vite + React + TypeScript** — the entire hub is client-side (canvas, Web Audio,
  `localStorage`, cross-window sync), so there is **no backend**. Vite gives fast
  builds and trivial static deployment.
- **React Router** (`createBrowserRouter`) with **lazy-loaded** heavy pages, so the
  homepage stays light and each canvas experience only downloads when opened.
- **Context + guarded `localStorage`** for settings/state — lighter than a state
  library, and every read is validated so corrupt data can't break the app.
- **Vitest** for the pure-logic modules (Game of Life rules, seeded RNG determinism,
  find/replace, daily-reset date keys).
- **Procedurally generated audio** (Web Audio oscillators) — no required binary audio
  assets. Icons are **inline SVG** — no required image assets. Nothing can "go
  missing".

---

## Getting started

Requires **Node 18+** (developed on Node 22).

```bash
npm install      # install dependencies
npm run dev      # start the dev server (http://localhost:5173)
npm run build    # type-check + production build → dist/
npm run preview  # preview the production build locally
npm run test     # run the Vitest suite
npm run lint     # type-check only (tsc --noEmit)
```

---

## Deploying to Vercel

This is a static Vite SPA. The included **`vercel.json`** rewrites every path to
`index.html` so that **directly visiting or reloading an internal route**
(e.g. `/game-of-life`) works in production.

**From the dashboard:**
1. Push this repo to GitHub.
2. In Vercel, **New Project → Import** the repo.
3. Framework preset: **Vite** (auto-detected). Build command `npm run build`,
   output directory `dist`. No environment variables required.
4. Deploy. Every push to the default branch auto-deploys.

**From the CLI:**
```bash
npm i -g vercel
vercel          # preview deploy
vercel --prod   # production deploy
```

---

## Customising

### Update a portal's destination
Edit **`src/portals.tsx`**. Each portal has an `href` and an `external` flag.
- Internal page → `href: "/some-route"`, `external: false` (add a matching route in
  `src/router.tsx` if it's a brand-new page).
- External site → `href: "https://…"`, `external: true` (opens in a new tab and is
  announced to screen readers as external).

### Replace a portal icon with custom artwork
Icons are inline SVG in **`src/components/PortalIcons.tsx`**, referenced from
`src/portals.tsx`. To use a character portrait or other image instead:
1. Drop the image in `public/icons/` (optimised **WebP/AVIF/PNG** recommended).
2. In `src/portals.tsx`, replace the portal's `icon:` value with, e.g.:
   ```tsx
   icon: <img src="/icons/portal-1.webp" alt="" className="tile-icon" />
   ```
   The tile styles the `.tile-icon` element and applies the accent glow. Because the
   built-in SVGs are the default, the site still renders correctly if an image URL is
   missing or fails to load — swap incrementally.

### Update the casino reward entries
Two ways:
- **In the app:** open the tracker → **Edit list** → add / edit / remove entries
  (name, reward, claim link, optional reset time). Changes persist on the device.
- **In code (defaults for new visitors):** edit `DEFAULT_ENTRIES` in
  **`src/pages/CasinoTracker.tsx`**.

Completion state is stored against the **local calendar day** and resets
automatically at local midnight — this works even if the site was closed overnight.

### Add or replace optional audio
By default all sounds are **synthesised** (`src/lib/audio.ts`) — no files needed and
audio is **off by default / never autoplays**. To use custom audio files instead,
add them to `public/` and load them with `HTMLAudioElement`/`AudioBuffer` inside
`AudioManager`, gated on `this.enabled` so the "off by default, user-enabled" rule
holds. The UI degrades gracefully if a file is missing.

---

## Accessibility & preferences

- Full keyboard support: tiles are focusable, **Enter/Space** activate, **number keys
  1–9** open the matching portal, **Escape** returns to the hub (never while typing in
  a field). Visible focus rings everywhere.
- **Reduced-motion** (`prefers-reduced-motion`) disables decorative animation, and FX
  defaults off when the OS requests it.
- Audio is **off by default** and only starts after a deliberate user action.
- External destinations are labelled as external; canvas experiences carry accessible
  descriptions; the quiz result is announced and never hidden by confetti.
- Settings (theme, FX, music, volume), saved Game-of-Life patterns, aquarium prefs,
  world seeds, find/replace rules, and casino state persist via guarded
  `localStorage` and recover cleanly from corrupt data.

---

## Project structure

```
src/
  main.tsx            app entry (providers + router)
  router.tsx          routes; heavy pages are lazy-loaded
  portals.tsx         the nine portal definitions (edit destinations here)
  lib/
    settings.tsx      theme / FX / music context + persistence
    storage.ts        safe, validated localStorage helpers
    usePersistentState.ts
    audio.ts          synthesised Web Audio sound manager
    rng.ts            seeded RNG (deterministic worlds)
    life.ts           Game of Life engine (pure, tested)
    findReplace.ts    find/replace + batch rules + presets (pure, tested)
    worldgen.ts       procedural world generator (pure, tested)
    dateKey.ts        local-day key for daily reset (pure, tested)
  components/         PortalShell, Controls, Particles, tiles, icons, errors
  pages/              the seven internal experiences
  test/               Vitest suites
vercel.json           SPA rewrite for direct-route reloads
```

---

## Testing & quality

- `npm run test` — **38 tests** cover Game of Life correctness, seeded-world
  determinism, find/replace (regex, whole-word, preserve-case, batch order, presets)
  and daily-reset date logic.
- `npm run build` — type-checks and produces an optimised, code-split bundle.

### Known limitations / notes
- The **Cross-Window Trick** relies on multiple desktop browser windows reporting
  their on-screen position; it shows a clear fallback message on mobile and when
  popups are blocked. Precision of `window.screenX/Y` varies slightly by browser.
- External destinations (portals 6 & 7) depend on those third-party sites being up;
  the tiles link out and never embed them.
- No binary icon or audio assets ship by default (SVG + synthesised audio); add your
  own via the steps above.
