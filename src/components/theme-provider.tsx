import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Theme = "light" | "dark" | "eye";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (t: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  setTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);

const STORAGE_KEY = "narriva-theme";
const VALID: Theme[] = ["light", "dark", "eye"];

function normalize(v: unknown): Theme {
  return VALID.includes(v as Theme) ? (v as Theme) : "dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");

  // 1. Load from localStorage immediately (before first paint ideally)
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) setThemeState(normalize(stored));
  }, []);

  // 2. Load from profile if signed in (overrides localStorage)
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("preferences")
        .eq("id", user.user.id)
        .maybeSingle();
      const prefs = profile?.preferences as Record<string, unknown> | undefined;
      const pref = prefs?.["theme"];
      if (alive && pref) {
        const t = normalize(pref);
        setThemeState(t);
        localStorage.setItem(STORAGE_KEY, t);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // 3. Apply theme to <html> whenever it changes
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark", "eye");
    root.classList.add(theme);
    root.dataset["theme"] = theme;
  }, [theme]);

  async function setTheme(t: Theme) {
    setThemeState(t);
    localStorage.setItem(STORAGE_KEY, t);
    const { data: user } = await supabase.auth.getUser();
    if (user.user) {
      // @ts-expect-error - RPC not in generated types
      await supabase.rpc("set_user_preference", { _key: "theme", _value: t });
    }
  }

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}
