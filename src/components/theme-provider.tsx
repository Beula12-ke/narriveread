import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

type Theme = "light" | "dark" | "system";
type ThemeContextValue = {
  theme: Theme;
  resolved: "light" | "dark";
  setTheme: (t: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  resolved: "dark",
  setTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("dark");

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem("narriva-theme") as Theme | null;
    if (stored) setThemeState(stored);
  }, []);

  // Load from profile if signed in (overrides local)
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
      const pref = prefs?.["theme"] as Theme | undefined;
      if (alive && pref) {
        setThemeState(pref);
        localStorage.setItem("narriva-theme", pref);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Apply theme to document
  useEffect(() => {
    const apply = () => {
      const isDark = theme === "dark" || (theme === "system" && systemPrefersDark());
      const root = document.documentElement;
      root.classList.toggle("dark", isDark);
      root.classList.toggle("light", !isDark);
      root.dataset["theme"] = isDark ? "dark" : "light";
      setResolved(isDark ? "dark" : "light");
    };
    apply();

    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
    return;
  }, [theme]);

  async function setTheme(t: Theme) {
    setThemeState(t);
    localStorage.setItem("narriva-theme", t);
    // Persist for signed-in users
    const { data: user } = await supabase.auth.getUser();
    if (user.user) {
      // @ts-expect-error - RPC not in generated types
      await supabase.rpc("set_user_preference", { _key: "theme", _value: t });
    }
  }

  return (
    <ThemeContext.Provider value={{ theme, resolved, setTheme }}>{children}</ThemeContext.Provider>
  );
}
