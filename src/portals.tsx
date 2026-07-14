import type { ReactNode } from "react";
import * as Icons from "./components/PortalIcons";

export interface Portal {
  /** 1-based index used for number-key shortcuts and display. */
  index: number;
  /** URL-safe id / internal route segment. */
  id: string;
  title: string;
  description: string;
  /** Internal route (e.g. "/game-of-life") or external URL. */
  href: string;
  external: boolean;
  /** Accent color used for the tile glow. */
  accent: string;
  icon: ReactNode;
}

/**
 * The nine portals. Internal routes are relative paths; external destinations
 * are absolute URLs opened in a new tab.
 *
 * To change a destination: edit `href` (and flip `external`) below.
 * To replace an icon with custom artwork: see README → "Replacing portal icons".
 */
export const PORTALS: Portal[] = [
  {
    index: 1,
    id: "cross-window",
    title: "Cross-Window Trick",
    description: "One glowing world shared across separate browser windows.",
    href: "/cross-window",
    external: false,
    accent: "#7ef9ff",
    icon: <Icons.CrossWindowIcon />,
  },
  {
    index: 2,
    id: "game-of-life",
    title: "Conway's Game of Life",
    description: "A polished, editable cellular-automaton playground.",
    href: "/game-of-life",
    external: false,
    accent: "#8affc1",
    icon: <Icons.LifeIcon />,
  },
  {
    index: 3,
    id: "aquarium",
    title: "Interactive Aquarium",
    description: "A calm digital tank of autonomous, reactive fish.",
    href: "/aquarium",
    external: false,
    accent: "#5cc8ff",
    icon: <Icons.AquariumIcon />,
  },
  {
    index: 4,
    id: "world-generator",
    title: "Procedural World Generator",
    description: "Seed-reproducible stylized islands and terrain maps.",
    href: "/world-generator",
    external: false,
    accent: "#c6ff8a",
    icon: <Icons.WorldIcon />,
  },
  {
    index: 5,
    id: "find-replace",
    title: "Find & Replace",
    description: "A genuinely useful batch text-processing utility.",
    href: "/find-replace",
    external: false,
    accent: "#ff9ff3",
    icon: <Icons.FindReplaceIcon />,
  },
  {
    index: 6,
    id: "palette-detective",
    title: "Palette Detective",
    description: "Palette analysis and image color utility.",
    href: "https://le-tspa-rt-y.vercel.app/",
    external: true,
    accent: "#b28bff",
    icon: <Icons.PaletteIcon />,
  },
  {
    index: 7,
    id: "auto-image-slicer",
    title: "Auto Image Slicer Ultra",
    description: "Automatic image slicing and export utility.",
    href: "https://auto-image-slicer-ultra.vercel.app/",
    external: true,
    accent: "#ff8ab4",
    icon: <Icons.SlicerIcon />,
  },
  {
    index: 8,
    id: "casino-tracker",
    title: "Daily Casino Rewards Tracker",
    description: "A configurable daily checklist for reward links.",
    href: "/casino-tracker",
    external: false,
    accent: "#ffd166",
    icon: <Icons.CasinoIcon />,
  },
  {
    index: 9,
    id: "idiot",
    title: "Are You an Idiot?",
    description: "A deliberately tiny two-button joke quiz.",
    href: "/idiot",
    external: false,
    accent: "#ff6b6b",
    icon: <Icons.IdiotIcon />,
  },
];
