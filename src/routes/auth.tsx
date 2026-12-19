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
    <main className="relative min-h-screen overflow-hidden">
      {/* --- Background layers --- */}

      {/* --- Full-bleed image (book + eucalyptus on linen) --- */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "url('/auth-hero.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center 45%",
          backgroundRepeat: "no-repeat",
          transform: "scale(1.05)",
        }}
      />

      {/* --- Dark navy overlay — tints the light image to match the theme --- */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(11,16,32,0.72) 0%, rgba(11,16,32,0.55) 40%, rgba(11,16,32,0.75) 100%)",
        }}
      />

      {/* --- Soft gold glow behind the card --- */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, color-mix(in oklch, var(--primary) 22%, transparent) 0%, transparent 70%)",
          filter: "blur(90px)",
        }}
      />

      {/* --- Foreground content --- */}
      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 py-12">
        {/* Back / Home bar */}
        <div className="mb-6 flex w-full max-w-md items-center justify-between">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="text-sm text-white/80 underline-offset-4 hover:underline hover:text-white"
          >
            ← Back
          </button>
          <a
            href="/"
            className="text-sm text-white/80 underline-offset-4 hover:underline hover:text-white"
          >
            Go home
          </a>
        </div>
        {/* Brand */}
        <div className="mb-8">
          <Brand />
        </div>
        {/* Card */}
        <section className="w-full max-w-md rounded-2xl border border-white/10 bg-card/90 p-8 shadow-2xl backdrop-blur-xl">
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
      </div>
    </main>
  );
}
