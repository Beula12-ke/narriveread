import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const AccountContext = createContext<{ user: User | null; ready: boolean }>({
  user: null,
  ready: false,
});
export const useAccount = () => useContext(AccountContext);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  useEffect(() => {
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    try {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (!alive) return;
        setUser(session?.user ?? null);
        setReady(true);
        if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED")
          void router.invalidate();
      });
      unsubscribe = () => subscription.unsubscribe();
    } catch {
      // Missing Supabase env vars: stay signed out instead of crashing public pages.
      if (alive) setReady(true);
      return () => {
        alive = false;
      };
    }
    void supabase.auth
      .getUser()
      .then(({ data }) => {
        if (alive) {
          setUser(data.user);
          setReady(true);
        }
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, [router]);
  return <AccountContext.Provider value={{ user, ready }}>{children}</AccountContext.Provider>;
}
