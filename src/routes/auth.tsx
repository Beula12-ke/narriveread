import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useAccount } from "@/components/account-provider";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordStrength } from "@/components/password-strength";
import { isStrongEnough, checkPassword } from "@/lib/password-rules";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/auth")({
  head: () =>
    pageHead(
      "Your listening library — Narriva Read",
      "Sign in or create an account to upload books and keep your narrated audio.",
    ),
  component: Auth,
});

function Auth() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [siEmail, setSiEmail] = useState("");
  const [siPassword, setSiPassword] = useState("");
  const [suEmail, setSuEmail] = useState("");
  const [suPassword, setSuPassword] = useState("");
  const [suDisplayName, setSuDisplayName] = useState("");
  const navigate = useNavigate();
  const { user } = useAccount();

  const passwordCheck = checkPassword(suPassword);
  const passwordOk = mode === "signin" || isStrongEnough(suPassword);
  async function finishAuth(userId: string) {
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const isAdmin = (roles ?? []).some((r) => r.role === "admin");
    await navigate({ to: isAdmin ? "/admin" : "/library" });
  }

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: siEmail.trim().toLowerCase(),
        password: siPassword,
      });
      if (error) throw error;
      if (!data.user) throw new Error("Sign in failed");
      toast.success("Signed in");
      await finishAuth(data.user.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(e: FormEvent) {
    e.preventDefault();
    if (mode === "signup" && !isStrongEnough(suPassword)) {
      toast.error("Pick a stronger password first — see the checklist below.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: suEmail.trim().toLowerCase(),
        password: suPassword,
        options: {
          data: { display_name: suDisplayName.trim() },
          emailRedirectTo: `${window.location.origin}/`,
        },
      });
      if (error) throw error;
      if (data.session && data.user) {
        toast.success("Account created");
        await finishAuth(data.user.id);
        return;
      }
      toast.success("Account created. Check your email to confirm, then sign in.", {
        duration: 6000,
      });
      setSiEmail(suEmail.trim().toLowerCase());
      setMode("signin");
      setSuEmail("");
      setSuPassword("");
      setSuDisplayName("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth` },
      });
      if (error) throw error;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to sign in with Google. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      {/* Soft background gradient — no image in canvas */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 30% 50%, color-mix(in oklch, var(--primary) 15%, transparent), transparent 70%)",
        }}
      />

      {/* Content grid */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-6">
        <div className="grid w-full max-w-6xl gap-8 lg:grid-cols-2">
          {/* Left — photo card */}
          <div className="hidden lg:flex lg:items-center lg:justify-center">
            <div className="relative aspect-[4/5] w-full max-w-[480px] overflow-hidden rounded-3xl border border-white/10 shadow-2xl">
              <img src="/auth-hero.jpg" alt="" className="h-full w-full object-cover" />
              {/* Soft edge vignette — blends the photo into the backdrop */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse 90% 90% at 50% 50%, transparent 55%, rgba(0,0,0,0.35) 100%)",
                }}
              />
              {/* Bottom vignette on the photo itself */}
              <div
                aria-hidden
                className="absolute inset-0"
                style={{
                  background: "linear-gradient(180deg, transparent 50%, rgba(0,0,0,0.5) 100%)",
                }}
              />
            </div>
          </div>
          {/* Right — sign-in card */}
          <div className="flex flex-col justify-center">
            <div className="mb-6 flex items-center">
              <button
                type="button"
                onClick={() => window.history.back()}
                className="text-sm text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
              >
                ← Back
              </button>
            </div>
            <div className="mb-8">
              <Brand />
            </div>
            <section className="mx-auto w-full max-w-[440px] rounded-2xl border border-white/10 bg-card/95 p-6 shadow-2xl backdrop-blur-sm">
              <h1>Your listening library</h1>
              {user && (
                <div className="mb-4 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                  Signed in as <strong>{user.email}</strong>.{" "}
                  <button
                    type="button"
                    className="text-primary underline"
                    onClick={async () => {
                      await supabase.auth.signOut();
                      window.location.reload();
                    }}
                  >
                    Sign out
                  </button>
                </div>
              )}
              <p className="auth-subtitle">Sign in to upload books and keep your narrated audio.</p>
              <div className="auth-tabs" role="tablist" aria-label="Account access">
                <Button
                  variant="ghost"
                  role="tab"
                  aria-selected={mode === "signin"}
                  aria-controls="account-form"
                  className={mode === "signin" ? "auth-tab active" : "auth-tab"}
                  onClick={() => setMode("signin")}
                >
                  Sign in
                </Button>
                <Button
                  variant="ghost"
                  role="tab"
                  aria-selected={mode === "signup"}
                  aria-controls="account-form"
                  className={mode === "signup" ? "auth-tab active" : "auth-tab"}
                  onClick={() => setMode("signup")}
                >
                  Create account
                </Button>
              </div>
              {mode === "signin" ? (
                <form id="account-form" className="auth-form" onSubmit={handleSignIn}>
                  <label className="form-field" htmlFor="si-email">
                    Email
                    <Input
                      id="si-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={siEmail}
                      onChange={(e) => setSiEmail(e.target.value)}
                    />
                  </label>
                  <label className="form-field" htmlFor="si-password">
                    Password
                    <Input
                      id="si-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={siPassword}
                      onChange={(e) => setSiPassword(e.target.value)}
                    />
                  </label>
                  <div className="auth-actions">
                    <Button variant="studio" className="w-full" disabled={busy}>
                      {busy ? "Signing in…" : "Sign in"}
                    </Button>
                    <Button variant="link" className="forgot-link" disabled={busy} asChild>
                      <Link to="/reset-password">Forgot password?</Link>
                    </Button>
                  </div>
                </form>
              ) : (
                <form id="account-form" className="auth-form" onSubmit={handleSignUp}>
                  <label className="form-field" htmlFor="su-name">
                    Display name
                    <Input
                      id="su-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={suDisplayName}
                      onChange={(e) => setSuDisplayName(e.target.value)}
                    />
                  </label>
                  <label className="form-field" htmlFor="su-email">
                    Email
                    <Input
                      id="su-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={suEmail}
                      onChange={(e) => setSuEmail(e.target.value)}
                    />
                  </label>
                  <label className="form-field" htmlFor="su-password">
                    Password (min 8 characters)
                    <Input
                      id="su-password"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      required
                      value={suPassword}
                      onChange={(e) => setSuPassword(e.target.value)}
                    />
                  </label>
                  <PasswordStrength password={suPassword} />
                  <div className="auth-actions">
                    <Button
                      variant="studio"
                      className="w-full"
                      disabled={busy || (mode === "signup" && !passwordOk)}
                    >
                      {busy ? "Creating account…" : "Create account"}
                    </Button>
                  </div>
                </form>
              )}
              <div className="auth-divider">
                <span>OR</span>
              </div>
              <Button variant="studioNav" className="w-full" disabled={busy} onClick={google}>
                Continue with Google
              </Button>
            </section>
            <div className="mt-6 text-center">
              <a
                href="/"
                className="text-sm text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
              >
                Continue without signing in →
              </a>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
