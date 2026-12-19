import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import {
  BookOpen,
  Clock,
  CreditCard,
  Eye,
  Flame,
  Headphones,
  Library,
  Moon,
  Sun,
  UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StudioShell, ReviewBadge } from "@/components/studio-shell";
import { useTheme, type Theme } from "@/components/theme-provider";
import { pageHead } from "@/lib/page-head";
import { useRoles } from "@/lib/covers";
import { formatClock } from "@/lib/library-rules";
import { ContributorApplyCard } from "@/components/contributor-apply-card";

export const Route = createFileRoute("/_authenticated/account")({
  head: () =>
    pageHead(
      "My activity — Narriva Read",
      "See your listening, saved books, uploads and account status on Narriva Read in one place.",
    ),
  component: Activity,
});

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
const KindIcon = ({ kind }: { kind: string }) =>
  kind === "audiobook" ? (
    <Headphones className="size-4 shrink-0 text-muted-foreground" />
  ) : (
    <BookOpen className="size-4 shrink-0 text-muted-foreground" />
  );
const when = (d: string) => new Date(d).toLocaleDateString();

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | number;
  icon?: ReactNode;
}) {
  return (
    <div className="group rounded-lg border p-4 transition hover:border-primary/50">
      {icon && <div className="mb-2 text-primary opacity-70 group-hover:opacity-100">{icon}</div>}
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

const THEME_OPTIONS: { value: Theme; label: string; icon: typeof Sun; desc: string }[] = [
  { value: "light", label: "Light", icon: Sun, desc: "Bright and crisp" },
  { value: "dark", label: "Dark", icon: Moon, desc: "Low-light comfort" },
  {
    value: "eye",
    label: "Eye protection",
    icon: Eye,
    desc: "Warm, low glare — best for long reading",
  },
];

function ThemeSection() {
  const { theme, setTheme } = useTheme();
  return (
    <Section title="Appearance">
      <div className="grid gap-3 sm:grid-cols-3">
        {THEME_OPTIONS.map((o) => {
          const Icon = o.icon;
          const active = theme === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => setTheme(o.value)}
              aria-pressed={active}
              className={`rounded-xl border p-4 text-left transition ${
                active ? "border-primary bg-primary/5" : "hover:border-primary/40"
              }`}
            >
              <Icon
                className={`mb-2 h-5 w-5 ${active ? "text-primary" : "text-muted-foreground"}`}
              />
              <p className="font-semibold">{o.label}</p>
              <p className="text-xs text-muted-foreground">{o.desc}</p>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

type Stats = {
  books_finished: number;
  listening_seconds: number;
  library_count: number;
  books_read: number;
};

function Activity() {
  const { user } = Route.useRouteContext();
  const roles = useRoles(user.id);
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      await navigate({ to: "/auth", replace: true });
    } finally {
      setSigningOut(false);
    }
  }
  const profile = useQuery({
    staleTime: 30_000,
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const progress = useQuery({
    staleTime: 30_000,
    queryKey: ["activity-progress", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listening_progress")
        .select("book_id, position_seconds, updated_at, books(title, author, kind)")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });
  const lists = useQuery({
    staleTime: 30_000,
    queryKey: ["activity-lists", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reading_lists")
        .select("id, name, reading_list_items(book_id, added_at, books(title, author, kind))")
        .eq("user_id", user.id)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const uploads = useQuery({
    staleTime: 30_000,
    queryKey: ["activity-uploads", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id, title, kind, status, review_status, review_note, updated_at")
        .eq("uploaded_by", user.id)
        .order("updated_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
  });
  const membership = useQuery({
    staleTime: 30_000,
    queryKey: ["activity-membership", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("memberships")
        .select("status, expires_at, subscription_plans(name)")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
  });
  const application = useQuery({
    staleTime: 30_000,
    queryKey: ["contributor-application", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("contributor_applications")
        .select("status, created_at")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
  });
  const stats = useQuery({
    staleTime: 60_000,
    queryKey: ["user-stats"],
    queryFn: async (): Promise<Stats> => {
      const { data, error } = await supabase.rpc("user_stats").single();
      if (error) throw error;
      if (!data) throw new Error("Stats unavailable");
      return data as Stats;
    },
  });
  const purchases = useQuery({
    staleTime: 60_000,
    queryKey: ["purchases", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("purchases")
        .select("id, amount, currency, status, created_at, paid_at, book_id, plan_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
  });

  const name = profile.data?.display_name || user.email;
  const saved = (lists.data ?? [])
    .flatMap((l) => (l.reading_list_items ?? []).map((i) => ({ ...i, list: l.name })))
    .sort((a, b) => b.added_at.localeCompare(a.added_at))
    .slice(0, 8);
  const plan = membership.data?.subscription_plans as { name: string } | null | undefined;
  const r = roles.data;
  const prefsRaw = profile.data?.preferences;
  const prefs: Record<string, unknown> =
    prefsRaw && typeof prefsRaw === "object" && !Array.isArray(prefsRaw)
      ? (prefsRaw as Record<string, unknown>)
      : {};
  const streak = Number(prefs["streak_days"] ?? 0);
  const lastRead =
    typeof prefs["last_read_date"] === "string" ? prefs["last_read_date"] : undefined;

  return (
    <StudioShell wide>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {profile.data?.avatar_url ? (
            <img
              src={profile.data.avatar_url}
              alt=""
              className="size-14 rounded-full object-cover"
            />
          ) : (
            <UserRound className="size-14 rounded-full border border-border p-3 text-muted-foreground" />
          )}
          <div>
            <h1 className="text-3xl font-semibold">Hi, {name}</h1>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <div className="mt-1 flex flex-wrap gap-1 text-xs">
              {r?.admin && (
                <span className="rounded-full border border-primary/50 px-2 py-0.5 text-primary">
                  Admin
                </span>
              )}
              {r?.contributor && (
                <span className="rounded-full border border-border px-2 py-0.5">Contributor</span>
              )}
              <span className="rounded-full border border-border px-2 py-0.5 text-muted-foreground">
                {r?.member
                  ? `Member${plan?.name ? ` · ${plan.name}` : ""}${membership.data?.expires_at ? ` until ${when(membership.data.expires_at)}` : ""}`
                  : "No active membership"}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {r?.admin && (
            <Button variant="studio" asChild>
              <Link to="/admin">Admin dashboard</Link>
            </Button>
          )}
          <Button variant="studioNav" asChild>
            <Link to="/profile">Edit profile</Link>
          </Button>
          <Button variant="outline" onClick={handleSignOut} disabled={signingOut}>
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </div>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-semibold">Contributor access</h2>
        <ContributorApplyCard />
      </section>

      {streak > 0 ? (
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Reading streak</p>
          <p className="text-2xl font-semibold">
            {streak} day{streak === 1 ? "" : "s"}
          </p>
          {lastRead ? <p className="text-xs text-muted-foreground">Last read: {lastRead}</p> : null}
        </div>
      ) : null}

      <Section title="Your stats">
        {stats.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : stats.isError ? (
          <p className="text-sm text-muted-foreground">
            Stats aren't available right now. Try again later.
          </p>
        ) : stats.data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard
              label="Books read"
              value={stats.data.books_read}
              icon={<BookOpen className="h-5 w-5" />}
            />
            <StatCard
              label="Audiobooks finished"
              value={stats.data.books_finished}
              icon={<Headphones className="h-5 w-5" />}
            />
            <StatCard
              label="Listening time"
              value={`${Math.floor(stats.data.listening_seconds / 3600)}h ${Math.floor(
                (stats.data.listening_seconds % 3600) / 60,
              )}m`}
              icon={<Clock className="h-5 w-5" />}
            />
            <StatCard
              label="In library"
              value={stats.data.library_count}
              icon={<Library className="h-5 w-5" />}
            />
            <StatCard
              label="Reading streak"
              value={`${streak} day${streak === 1 ? "" : "s"}`}
              icon={<Flame className="h-5 w-5" />}
            />
          </div>
        ) : null}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="Continue listening"
          action={
            <Button variant="link" size="sm" asChild>
              <Link to="/library">Browse library</Link>
            </Button>
          }
        >
          {progress.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : progress.data?.length ? (
            <ul className="divide-y divide-border">
              {progress.data.map((p) => {
                const b = p.books as { title: string; author: string; kind: string } | null;
                return (
                  <li key={p.book_id} className="flex items-center gap-3 py-2 text-sm">
                    <KindIcon kind={b?.kind ?? "audiobook"} />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{b?.title ?? "Unavailable book"}</span>
                      <span className="block text-xs text-muted-foreground">
                        At {formatClock(Number(p.position_seconds))} · {when(p.updated_at)}
                      </span>
                    </span>
                    {b && (
                      <Button variant="studioNav" size="sm" asChild>
                        <Link to="/listen/$bookId" params={{ bookId: p.book_id }} preload="intent">
                          Resume
                        </Link>
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing in progress yet. Start an audiobook from the library and it will appear here.
            </p>
          )}
        </Section>

        <Section
          title="Saved books"
          action={
            <Button variant="link" size="sm" asChild>
              <Link to="/lists">My lists ({lists.data?.length ?? 0})</Link>
            </Button>
          }
        >
          {lists.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : saved.length ? (
            <ul className="divide-y divide-border">
              {saved.map((s) => {
                const b = s.books as { title: string; author: string; kind: string } | null;
                return (
                  <li
                    key={`${s.list}-${s.book_id}`}
                    className="flex items-center gap-3 py-2 text-sm"
                  >
                    <KindIcon kind={b?.kind ?? "ebook"} />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{b?.title ?? "Unavailable book"}</span>
                      {b?.author && <span className="text-muted-foreground"> · {b.author}</span>}
                      <span className="block text-xs text-muted-foreground">
                        In “{s.list}” · saved {when(s.added_at)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              You haven't saved any books yet. Tap Save on a book in the library.
            </p>
          )}
        </Section>
      </div>

      <Section
        title="My uploads"
        action={
          r?.contributor || r?.admin ? (
            <Button variant="studioNav" size="sm" asChild>
              <Link to="/studio">Open studio</Link>
            </Button>
          ) : undefined
        }
      >
        {uploads.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : uploads.data?.length ? (
          <ul className="divide-y divide-border">
            {uploads.data.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <KindIcon kind={b.kind} />
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{b.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    Updated {when(b.updated_at)}
                    {b.review_note ? ` · ${b.review_note}` : ""}
                  </span>
                </span>
                <ReviewBadge review={b.review_status} status={b.status} />
                <Button variant="link" size="sm" asChild>
                  <Link to="/studio/$bookId" params={{ bookId: b.id }}>
                    Open
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        ) : r?.contributor || r?.admin ? (
          <p className="text-sm text-muted-foreground">
            No uploads yet. Open the studio to add your first book or audiobook.
          </p>
        ) : application.data?.status === "pending" ? (
          <p className="text-sm text-muted-foreground">
            Your request to become a contributor is waiting for an administrator.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Want to publish your own books?{" "}
            <Link to="/profile" className="text-primary underline">
              Request contributor access
            </Link>
            .
          </p>
        )}
      </Section>

      <ThemeSection />

      <Section
        title="Purchases"
        action={
          <Button variant="link" size="sm" asChild>
            <Link to="/pricing">Manage plan</Link>
          </Button>
        }
      >
        {purchases.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : purchases.isError ? (
          <p className="text-sm text-muted-foreground">
            Payment history isn't available right now. Try again later.
          </p>
        ) : purchases.data?.length ? (
          <ul className="divide-y divide-border">
            {purchases.data.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <CreditCard className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="font-medium">
                    {p.plan_id ? "Membership plan" : "Book purchase"}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {p.book_id ? "Book" : p.plan_id ? "Membership" : "Purchase"} ·{" "}
                    {when(p.created_at)}
                    {p.paid_at ? ` · paid ${when(p.paid_at)}` : ""}
                  </span>
                </span>
                <span className="font-medium">
                  {p.currency} {p.amount}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-xs capitalize ${
                    p.status === "paid"
                      ? "border-primary/50 text-primary"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {p.status}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No purchases yet. Choose a book or membership to get started.
          </p>
        )}
      </Section>
    </StudioShell>
  );
}
