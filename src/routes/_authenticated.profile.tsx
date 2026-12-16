import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/page-head";
import { useQuery } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { useRoles } from "@/lib/covers";

function profileQuery(id: string) {
  return queryOptions({
    queryKey: ["profile", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}
export const Route = createFileRoute("/_authenticated/profile")({
  head: () =>
    pageHead(
      "Your account — Narriva Read",
      "Manage your Narriva Read display name, avatar, and listening preferences.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery(context.user.id)),
  component: Profile,
});
function Profile() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(profileQuery(user.id));
  const [name, setName] = useState(data?.display_name ?? "");
  const [avatar, setAvatar] = useState(data?.avatar_url ?? "");
  const [voice, setVoice] = useState(() => {
    const prefs = data?.preferences;
    return prefs &&
      typeof prefs === "object" &&
      !Array.isArray(prefs) &&
      typeof prefs["voice"] === "string"
      ? prefs["voice"]
      : "Default";
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("profiles").upsert({
      id: user.id,
      display_name: name,
      avatar_url: avatar,
      preferences: { voice },
      updated_at: new Date().toISOString(),
    });
    setMessage(error?.message ?? "Your profile is saved.");
    setBusy(false);
    if (!error) await queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
  }
  return (
    <main className="auth-page">
      <div className="auth-wrap">
        <div className="auth-brand">
          <Brand />
        </div>
        <section className="auth-panel">
          <h1>Your account</h1>
          <p className="auth-subtitle">{user.email}</p>
          <form className="auth-form" onSubmit={save}>
            {avatar ? (
              <img className="profile-avatar" src={avatar} alt="Your avatar" />
            ) : (
              <UserRound className="profile-avatar p-4 text-muted-foreground" />
            )}
            <label className="form-field">
              Display name
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <label className="form-field">
              Avatar URL
              <Input type="url" value={avatar} onChange={(e) => setAvatar(e.target.value)} />
            </label>
            <label className="form-field">
              Preferred voice
              <Input value={voice} onChange={(e) => setVoice(e.target.value)} />
            </label>
            <Button variant="studio" disabled={busy}>
              {busy ? "Saving…" : "Save profile"}
            </Button>
            {message && (
              <p role="status" className="form-message">
                {message}
              </p>
            )}
          </form>
          <ContributorAccess userId={user.id} />
          <div className="mt-4 flex justify-between">
            <span className="flex gap-3">
              <Button variant="link" asChild>
                <Link to="/account">My activity</Link>
              </Button>
              <Button variant="link" asChild>
                <Link to="/">Go home</Link>
              </Button>
              <Button variant="link" asChild>
                <Link to="/library">Library</Link>
              </Button>
            </span>
            <Button
              variant="link"
              onClick={async () => {
                await supabase.auth.signOut();
                queryClient.clear();
                await navigate({ to: "/auth" });
              }}
            >
              Sign out
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}

function ContributorAccess({ userId }: { userId: string }) {
  const roles = useRoles(userId);
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const app = useQuery({
    staleTime: 30_000,
    queryKey: ["contributor-application", userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("contributor_applications")
        .select("status,created_at")
        .eq("user_id", userId)
        .maybeSingle();
      return data;
    },
  });
  if (roles.isLoading || app.isLoading) return null;
  if (roles.data?.admin || roles.data?.contributor)
    return (
      <div className="mt-6 rounded-xl border border-border p-4 text-sm">
        <p className="font-medium">Contributor studio</p>
        <p className="text-muted-foreground">
          Upload your books and audiobooks and track their review.
        </p>
        <Button variant="studioNav" size="sm" className="mt-2" asChild>
          <Link to="/studio">Open studio</Link>
        </Button>
      </div>
    );
  if (app.data?.status === "pending")
    return (
      <p className="mt-6 rounded-xl border border-border p-4 text-sm">
        Your request to become a contributor is waiting for an administrator.
      </p>
    );
  return (
    <form
      className="mt-6 grid gap-2 rounded-xl border border-border p-4 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg("");
        const { error } = app.data
          ? {
              error: {
                message:
                  "Your earlier request was declined. Contact the library team to try again.",
              },
            }
          : await supabase
              .from("contributor_applications")
              .insert({ user_id: userId, message: note.trim() });
        if (error) setMsg(error.message);
        else await queryClient.invalidateQueries({ queryKey: ["contributor-application", userId] });
      }}
    >
      <p className="font-medium">Become a contributor</p>
      <p className="text-muted-foreground">
        Authors and publishers can upload books and audiobooks after approval.
      </p>
      <Textarea
        aria-label="About your work"
        placeholder="Tell us about the books or audio you'd like to publish"
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <Button variant="studioNav" size="sm">
        Request access
      </Button>
      {msg && (
        <p role="alert" className="text-destructive">
          {msg}
        </p>
      )}
    </form>
  );
}
