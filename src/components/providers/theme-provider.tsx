"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type ThemeMode = "light" | "dark" | "system";
type AccentColor = "violet" | "blue" | "emerald" | "rose" | "orange" | "teal";

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedMode: "light" | "dark";
  accent: AccentColor;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentColor) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const MODE_KEY = "taskforge.theme";
const ACCENT_KEY = "taskforge.accent";

const ACCENTS: AccentColor[] = ["violet", "blue", "emerald", "rose", "orange", "teal"];

function getSystemDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyTheme(mode: ThemeMode, accent: AccentColor) {
  const root = document.documentElement;
  const dark = mode === "dark" || (mode === "system" && getSystemDark());
  root.classList.toggle("dark", dark);
  root.dataset.accent = accent;
  root.style.colorScheme = dark ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [accent, setAccentState] = useState<AccentColor>("violet");
  const [resolvedMode, setResolvedMode] = useState<"light" | "dark">("light");

  // Load saved preferences after mount.
  useEffect(() => {
    const savedMode = localStorage.getItem(MODE_KEY) as ThemeMode | null;
    const savedAccent = localStorage.getItem(ACCENT_KEY) as AccentColor | null;
    const nextMode: ThemeMode =
      savedMode === "light" || savedMode === "dark" || savedMode === "system" ? savedMode : "system";
    const nextAccent: AccentColor =
      savedAccent && ACCENTS.includes(savedAccent) ? savedAccent : "violet";
    setModeState(nextMode);
    setAccentState(nextAccent);
    applyTheme(nextMode, nextAccent);
    setResolvedMode(nextMode === "dark" || (nextMode === "system" && getSystemDark()) ? "dark" : "light");
  }, []);

  // Follow system changes when mode is "system".
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      if (mode !== "system") return;
      applyTheme("system", accent);
      setResolvedMode(mq.matches ? "dark" : "light");
    };
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [mode, accent]);

  const setMode = useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      localStorage.setItem(MODE_KEY, next);
      applyTheme(next, accent);
      setResolvedMode(next === "dark" || (next === "system" && getSystemDark()) ? "dark" : "light");
    },
    [accent]
  );

  const setAccent = useCallback(
    (next: AccentColor) => {
      setAccentState(next);
      localStorage.setItem(ACCENT_KEY, next);
      applyTheme(mode, next);
    },
    [mode]
  );

  const toggleMode = useCallback(() => {
    setMode(resolvedMode === "dark" ? "light" : "dark");
  }, [resolvedMode, setMode]);

  const value = useMemo(
    () => ({ mode, resolvedMode, accent, setMode, setAccent, toggleMode }),
    [mode, resolvedMode, accent, setMode, setAccent, toggleMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
