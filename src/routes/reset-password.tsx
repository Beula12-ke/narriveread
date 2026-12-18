import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordStrength } from "@/components/password-strength";
import { isStrongEnough } from "@/lib/password-rules";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/reset-password")({
  head: () =>
    pageHead(
      "Reset your password — Narriva Read",
      "Choose a new password for your Narriva Read listening library.",
    ),
  component: ResetPassword,
});

function ResetPassword() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") === "recovery") setValid(true);
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) setValid(true);
    });
  }, []);

  async function requestReset(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setRequested(true);
      toast.success("Check your email for a password reset link.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to send the reset link. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isStrongEnough(password)) {
      toast.error("Pick a stronger password first — see the checklist below.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      toast.success("Your password has been updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update your password.");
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
          <h1>Reset your password</h1>
          {valid && !done ? (
            <form className="auth-form" onSubmit={submit}>
          <label className="form-field">
            New password
            <Input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <PasswordStrength password={password} />
          <Button variant="studio" disabled={busy || !isStrongEnough(password)}>
            {busy ? "Saving…" : "Save new password"}
          </Button>
            </form>
          ) : done ? (
            <p className="auth-subtitle">
              Your password has been updated. You can now sign in with your new password.
            </p>
          ) : requested ? (
            <p className="auth-subtitle">Check your email for a password reset link.</p>
          ) : (
            <form className="auth-form" onSubmit={requestReset}>
              <p className="auth-subtitle">
                Enter your email and we will send you a link to reset your password.
              </p>
              <label className="form-field">
                Email
                <Input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <Button variant="studio" disabled={busy}>
                {busy ? "Sending…" : "Send reset link"}
              </Button>
            </form>
          )}
          <Button asChild variant="link" className="w-full mt-4">
            <Link to="/auth">Back to sign in</Link>
          </Button>
        </section>
      </div>
    </main>
  );
}
