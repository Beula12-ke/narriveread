import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const [password, setPassword] = useState("");
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") === "recovery") setValid(true);
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) setValid(true);
    });
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(error?.message ?? "Your password has been updated.");
    setDone(!error);
    setBusy(false);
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
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <Button variant="studio" disabled={busy}>
                {busy ? "Saving…" : "Save new password"}
              </Button>
            </form>
          ) : !done ? (
            <p className="auth-subtitle">Open the password reset link from your email.</p>
          ) : null}
          {message && (
            <p role="status" className="form-message mt-4">
              {message}
            </p>
          )}
          <Button asChild variant="link" className="w-full mt-4">
            <Link to="/auth">Back to sign in</Link>
          </Button>
        </section>
      </div>
    </main>
  );
}
