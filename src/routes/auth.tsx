import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useAccount } from "@/components/account-provider";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const navigate = useNavigate();
  const { user } = useAccount();
  useEffect(() => {
    if (user) void navigate({ to: "/library", replace: true });
  }, [user, navigate]);
  const showMessage = (text: string, failed = false) => {
    setMessage(text);
    setError(failed);
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    showMessage("");
    try {
      const result =
        mode === "signin"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: window.location.origin },
            });
      if (result.error) {
        showMessage(result.error.message, true);
        return;
      }
      if (result.data.session) await navigate({ to: "/library" });
      else showMessage("Check your email to confirm your account.");
    } catch {
      showMessage("Unable to connect. Please try again.", true);
    } finally {
      setBusy(false);
    }
  }
  async function forgotPassword() {
    if (!email.trim()) {
      showMessage("Enter your email first, then tap Forgot password.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      showMessage(error?.message ?? "Check your email for a password reset link.", Boolean(error));
    } catch {
      showMessage("Unable to send the reset link. Please try again.", true);
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setBusy(true);
    showMessage("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth` },
      });
      if (error) showMessage(error.message, true);
    } catch {
      showMessage("Unable to sign in with Google. Please try again.", true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <div className="auth-wrap">
        <div className="auth-brand">
          <Brand />
        </div>
        <section className="auth-panel">
          <h1>Your listening library</h1>
          <p className="auth-subtitle">Sign in to upload books and keep your narrated audio.</p>
          <div className="auth-tabs" role="tablist" aria-label="Account access">
            <Button
              variant="ghost"
              role="tab"
              aria-selected={mode === "signin"}
              aria-controls="account-form"
              className={mode === "signin" ? "auth-tab active" : "auth-tab"}
              onClick={() => {
                setMode("signin");
                showMessage("");
              }}
            >
              Sign in
            </Button>
            <Button
              variant="ghost"
              role="tab"
              aria-selected={mode === "signup"}
              aria-controls="account-form"
              className={mode === "signup" ? "auth-tab active" : "auth-tab"}
              onClick={() => {
                setMode("signup");
                showMessage("");
              }}
            >
              Create account
            </Button>
          </div>
          <form id="account-form" className="auth-form" onSubmit={submit}>
            <label className="form-field" htmlFor="email">
              Email
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="form-field" htmlFor="password">
              Password
              <Input
                id="password"
                type="password"
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <div className="auth-actions">
              <Button variant="studio" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
              </Button>
              {mode === "signin" && (
                <Button
                  type="button"
                  variant="link"
                  className="forgot-link"
                  disabled={busy}
                  onClick={forgotPassword}
                >
                  Forgot password?
                </Button>
              )}
            </div>
            {message && (
              <p
                role={error ? "alert" : "status"}
                className={`form-message ${error ? "form-error" : ""}`}
              >
                {message}
              </p>
            )}
          </form>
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
