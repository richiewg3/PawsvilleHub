import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadJSON, saveJSON } from "./storage";
import { audio, type SoundName } from "./audio";

export type Theme = "dark-glass" | "wireframe";

export interface Settings {
  theme: Theme;
  fx: boolean;
  music: boolean;
  volume: number; // 0..1
}

const DEFAULTS: Settings = {
  theme: "dark-glass",
  fx: true,
  music: false, // never autoplay
  volume: 0.6,
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function validate(v: unknown): v is Partial<Settings> {
  return typeof v === "object" && v != null;
}

interface SettingsContextValue extends Settings {
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setFx: (on: boolean) => void;
  setMusic: (on: boolean) => void;
  setVolume: (v: number) => void;
  /** Whether decorative motion should run right now (respects reduced-motion). */
  motionEnabled: boolean;
  playSound: (name: SoundName) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => {
    const stored = loadJSON<Partial<Settings>>("settings", {}, validate);
    const merged = { ...DEFAULTS, ...stored };
    // FX defaults off when the OS asks for reduced motion (unless user chose it).
    if (stored.fx === undefined && prefersReducedMotion()) merged.fx = false;
    // Music never starts on by default, regardless of stored value being true
    // is allowed — but we still require a user gesture to actually resume audio.
    return merged;
  });

  const reducedMotion = usePrefersReducedMotion();
  const motionEnabled = settings.fx && !reducedMotion;

  // Persist + reflect theme on <html>.
  useEffect(() => {
    saveJSON("settings", settings);
    document.documentElement.setAttribute("data-theme", settings.theme);
    document.documentElement.setAttribute("data-fx", settings.fx ? "on" : "off");
  }, [settings]);

  // Wire audio manager to settings.
  useEffect(() => {
    audio.setEnabled(settings.music);
    audio.setVolume(settings.volume);
    if (settings.music) audio.startMusic();
    else audio.stopMusic();
  }, [settings.music, settings.volume]);

  // Pause music when tab hidden; resume when visible (only if enabled).
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) audio.stopMusic();
      else if (settings.music) audio.startMusic();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [settings.music]);

  const setTheme = useCallback((theme: Theme) => setSettings((s) => ({ ...s, theme })), []);
  const toggleTheme = useCallback(
    () => setSettings((s) => ({ ...s, theme: s.theme === "dark-glass" ? "wireframe" : "dark-glass" })),
    [],
  );
  const setFx = useCallback((fx: boolean) => setSettings((s) => ({ ...s, fx })), []);
  const setMusic = useCallback((music: boolean) => setSettings((s) => ({ ...s, music })), []);
  const setVolume = useCallback((volume: number) => setSettings((s) => ({ ...s, volume })), []);

  const playSound = useCallback((name: SoundName) => audio.play(name), []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      ...settings,
      setTheme,
      toggleTheme,
      setFx,
      setMusic,
      setVolume,
      motionEnabled,
      playSound,
    }),
    [settings, setTheme, toggleTheme, setFx, setMusic, setVolume, motionEnabled, playSound],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handler = () => setReduced(mq.matches);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);
  return reduced;
}
