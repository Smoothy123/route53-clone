"use client";

import { applyDensity, applyMode, Density, Mode } from "@cloudscape-design/global-styles";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { applyConsoleTheme } from "./theme";

export type VisualMode = "light" | "dark" | "system";
export type DensityPref = "comfortable" | "compact";

interface PreferencesValue {
  mode: VisualMode;
  density: DensityPref;
  resolvedMode: "light" | "dark";
  setMode: (m: VisualMode) => void;
  setDensity: (d: DensityPref) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

function read<T extends string>(key: string, fallback: T): T {
  try {
    return (localStorage.getItem(key) as T) || fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<VisualMode>("light");
  const [density, setDensityState] = useState<DensityPref>("comfortable");
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    applyConsoleTheme();
    setModeState(read<VisualMode>("r53.mode", "light"));
    setDensityState(read<DensityPref>("r53.density", "comfortable"));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const resolvedMode = mode === "system" ? (systemDark ? "dark" : "light") : mode;

  useEffect(() => {
    applyMode(resolvedMode === "dark" ? Mode.Dark : Mode.Light);
    document.documentElement.dataset.theme = resolvedMode;
  }, [resolvedMode]);

  useEffect(() => {
    applyDensity(density === "compact" ? Density.Compact : Density.Comfortable);
  }, [density]);

  const setMode = useCallback((m: VisualMode) => {
    setModeState(m);
    write("r53.mode", m);
  }, []);
  const setDensity = useCallback((d: DensityPref) => {
    setDensityState(d);
    write("r53.density", d);
  }, []);

  const value = useMemo(
    () => ({ mode, density, resolvedMode, setMode, setDensity }) as PreferencesValue,
    [mode, density, resolvedMode, setMode, setDensity],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used inside PreferencesProvider");
  return ctx;
}

/** Persist a piece of UI state (e.g. table preferences) per browser. */
export function useStoredState<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue({ ...initial, ...JSON.parse(raw) });
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (v: T) => {
      setValue(v);
      write(key, JSON.stringify(v));
    },
    [key],
  );
  return [value, set];
}
