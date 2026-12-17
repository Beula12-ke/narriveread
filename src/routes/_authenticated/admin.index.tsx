import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, BookOpen, Headphones, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AdminActivityTimeline } from "@/components/admin-activity-timeline";
import { AdminAnalytics } from "@/components/admin-analytics";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudioShell } from "@/components/studio-shell";
import { pageHead } from "@/lib/page-head";
import { useRoles } from "@/lib/covers";
import { BILLING_INTERVALS, type BillingInterval } from "@/lib/library-rules";
import {
  adminAuditLog,
  adminListUsers,
  adminReports,
  adminSavePlan,
  adminSetFeatured,
  adminUpdateUser,
  confirmUserEmail,
  listContributorApplications,
  reviewContributorApplication,
} from "@/lib/admin.functions";
import { AdminContributorApps } from "@/components/admin-contributor-apps";
import { ilikePattern } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () =>
    pageHead(
      "Admin dashboard — Narriva Read",
      "Manage readers, books, plans, featured titles and reports for Narriva Read.",
    ),
  component: AdminDashboard,
});

const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm";

function AdminDashboard() {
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
  if (roles.isLoading)
    return (
      <StudioShell wide>
        <p className="text-muted-foreground">Checking access…</p>
      </StudioShell>
    );
  if (!roles.data?.admin)
    return (
      <StudioShell wide>
        <h1 className="text-2xl font-semibold">Admins only</h1>
        <p className="text-muted-foreground">Your account does not have administrator access.</p>
      </StudioShell>
    );
  return (
    <StudioShell wide>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Admin dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Readers, content, plans and reports in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="studio" asChild>
            <Link to="/admin/library">Books, uploads & approvals</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/admin/import">Import books (CSV)</Link>
          </Button>
          <Button variant="outline" onClick={handleSignOut} disabled={signingOut}>
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </div>
      <section className="mb-10">
        <h2 className="mb-4 text-2xl font-semibold">Analytics</h2>
        <AdminAnalytics />
      </section>
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">Reports</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="admins">Admins</TabsTrigger>
          <TabsTrigger value="contributors">Contributors</TabsTrigger>
          <TabsTrigger value="plans">Plans</TabsTrigger>
          <TabsTrigger value="featured">Homepage</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <Overview />
        </TabsContent>
        <TabsContent value="users">
          <Users selfId={user.id} />
        </TabsContent>
        <TabsContent value="admins">
          <Admins selfId={user.id} />
        </TabsContent>
        <TabsContent value="contributors">
          <AdminContributorApps />
        </TabsContent>
        <TabsContent value="plans">
          <Plans />
        </TabsContent>
        <TabsContent value="featured">
          <Featured />
        </TabsContent>
        <TabsContent value="payments">
          <Payments />
        </TabsContent>
      </Tabs>
    </StudioShell>
  );
}

function Card({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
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
function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Overview() {
  const fn = useServerFn(adminReports);
  const { data, error, isLoading, refetch, isFetching } = useQuery({
    staleTime: 30_000,
    queryKey: ["admin-reports"],
    queryFn: () => fn({}),
    retry: false,
  });
  if (isLoading) return <p className="text-muted-foreground">Loading reports…</p>;
  if (error || !data)
    return (
      <p role="alert" className="text-destructive">
        {error?.message ?? "Could not load reports."}
      </p>
    );
  return (
    <div className="space-y-4">
      {(data.pendingReviews > 0 || data.pendingApps > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
          <span>
            {data.pendingReviews} submission{data.pendingReviews === 1 ? "" : "s"} waiting for
            approval · {data.pendingApps} contributor request{data.pendingApps === 1 ? "" : "s"}
          </span>
          <Button variant="studio" size="sm" asChild>
            <Link to="/admin/library">Review now</Link>
          </Button>
        </div>
      )}
      <Card
        title="Readers"
        action={
          <Button
            variant="studioNav"
            size="sm"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Registered users" value={data.users.total.toLocaleString()} />
          <Stat
            label="New (30 days)"
            value={data.users.new30.toLocaleString()}
            hint={`${data.users.new7} this week`}
          />
          <Stat label="Active members" value={data.users.activeMembers.toLocaleString()} />
          <Stat label="Listeners (30 days)" value={data.listeners30.toLocaleString()} />
          <Stat
            label="Contributors"
            value={data.users.contributors.toLocaleString()}
            hint={`${data.users.admins} admin${data.users.admins === 1 ? "" : "s"}`}
          />
          <Stat label="Suspended" value={data.users.suspended.toLocaleString()} />
        </div>
      </Card>
      <Card title="Content">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Published" value={data.books.published.toLocaleString()} />
          <Stat label="Ebooks" value={data.books.ebooks.toLocaleString()} />
          <Stat label="Audiobooks" value={data.books.audiobooks.toLocaleString()} />
          <Stat label="Drafts & in progress" value={data.books.drafts.toLocaleString()} />
          <Stat label="Failed uploads" value={data.books.failed.toLocaleString()} />
          <Stat
            label="Uploads (30 days)"
            value={data.recentUploads.toLocaleString()}
            hint={`${data.books.hidden} hidden`}
          />
        </div>
      </Card>
      <Card title="Most saved books">
        {data.popular.length ? (
          <ol className="divide-y divide-border">
            {data.popular.map((b, i) => (
              <li key={b.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-5 text-muted-foreground">{i + 1}</span>
                {b.kind === "audiobook" ? (
                  <Headphones className="size-4 text-muted-foreground" />
                ) : (
                  <BookOpen className="size-4 text-muted-foreground" />
                )}
                <span className="flex-1">
                  <span className="font-medium">{b.title}</span>
                  {b.author && <span className="text-muted-foreground"> · {b.author}</span>}
                </span>
                <span className="text-muted-foreground">
                  {b.count} save{b.count === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">No books saved to reading lists yet.</p>
        )}
      </Card>
      <Card title="Revenue">
        <p className="text-sm text-muted-foreground">
          Monthly revenue, renewals and failed payments will appear here once payments are switched
          on.
        </p>
      </Card>
      <section className="mt-8">
        <AdminActivityTimeline />
      </section>
    </div>
  );
}

function Admins({ selfId }: { selfId: string }) {
  const listFn = useServerFn(adminListUsers);
  const update = useServerFn(adminUpdateUser);
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ text: string; failed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const admins = useQuery({
    staleTime: 30_000,
    queryKey: ["admin-users", "admins-tab"],
    queryFn: () => listFn({ data: { search: "", filter: "admins", page: 0 } }),
  });
  async function refresh() {
    await qc.invalidateQueries({ queryKey: ["admin-users"] });
    await qc.invalidateQueries({ queryKey: ["admin-audit"] });
    await qc.invalidateQueries({ queryKey: ["admin-reports"] });
  }
  async function addAdmin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const wanted = email.trim().toLowerCase();
      const found = (await listFn({ data: { search: wanted, filter: "all", page: 0 } })).rows.find(
        (u) => u.email.toLowerCase() === wanted,
      );
      if (!found)
        setMsg({
          text: "No account uses that email. Ask them to create an account first, then try again.",
          failed: true,
        });
      else if (found.roles.includes("admin"))
        setMsg({ text: `${found.email} is already an admin.`, failed: false });
      else {
        await update({ data: { userId: found.id, action: "grant_admin", reason: "" } });
        setMsg({ text: `${found.email} is now an admin.`, failed: false });
        setEmail("");
        await refresh();
      }
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not add admin.", failed: true });
    }
    setBusy(false);
  }
  async function removeAdmin(id: string, who: string) {
    if (!window.confirm(`Remove admin access from ${who}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      await update({ data: { userId: id, action: "revoke_admin", reason: "" } });
      setMsg({ text: `${who} is no longer an admin.`, failed: false });
      await refresh();
    } catch (err) {
      setMsg({
        text: err instanceof Error ? err.message : "Could not remove admin.",
        failed: true,
      });
    }
    setBusy(false);
  }
  return (
    <div className="space-y-4">
      <Card title="Make someone an admin">
        <p className="text-sm text-muted-foreground">
          Admins can manage users, books, plans and the homepage. The person must already have a
          Narriva Read account.
        </p>
        <form className="flex flex-wrap gap-2" onSubmit={addAdmin}>
          <Input
            type="email"
            required
            aria-label="Email of new admin"
            className="min-w-0 flex-1"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button variant="studio" disabled={busy || !email.trim()}>
            {busy ? "Please wait…" : "Make admin"}
          </Button>
        </form>
        {msg && (
          <p
            role={msg.failed ? "alert" : "status"}
            className={`text-sm ${msg.failed ? "text-destructive" : "text-muted-foreground"}`}
          >
            {msg.text}
          </p>
        )}
      </Card>
      <Card title={`Current admins${admins.data ? ` (${admins.data.total})` : ""}`}>
        {admins.isLoading && <p className="text-sm text-muted-foreground">Loading admins…</p>}
        {admins.error && (
          <p role="alert" className="text-sm text-destructive">
            {admins.error.message}
          </p>
        )}
        <ul className="divide-y divide-border">
          {admins.data?.rows.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="font-medium">
                  {u.name || u.email}
                  {u.id === selfId && <span className="text-muted-foreground"> (you)</span>}
                </p>
                <p className="text-xs text-muted-foreground">{u.email}</p>
              </div>
              {u.id !== selfId && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  disabled={busy}
                  onClick={() => void removeAdmin(u.id, u.email)}
                >
                  Remove admin
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <AuditLog />
    </div>
  );
}

function AuditLog() {
  const fn = useServerFn(adminAuditLog);
  const [action, setAction] = useState<"all" | "grant_admin" | "revoke_admin">("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, isLoading } = useQuery({
    staleTime: 30_000,
    queryKey: ["admin-audit", action, search, from, to, page],
    queryFn: () => fn({ data: { action, search, from, to, page } }),
  });
  const reset = () => setPage(0);
  return (
    <Card title={`Admin access history${data ? ` (${data.total})` : ""}`}>
      <div className="flex flex-wrap gap-2">
        <Input
          className="min-w-0 flex-1"
          aria-label="Search history by email"
          placeholder="Search by email"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            reset();
          }}
        />
        <select
          aria-label="Filter by change"
          className={selectClass}
          value={action}
          onChange={(e) => {
            setAction(e.target.value as typeof action);
            reset();
          }}
        >
          <option value="all">All changes</option>
          <option value="grant_admin">Admin granted</option>
          <option value="revoke_admin">Admin removed</option>
        </select>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          From
          <Input
            type="date"
            aria-label="From date"
            className="h-9 w-auto"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              reset();
            }}
          />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          To
          <Input
            type="date"
            aria-label="To date"
            className="h-9 w-auto"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              reset();
            }}
          />
        </label>
        {(search || action !== "all" || from || to) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setAction("all");
              setFrom("");
              setTo("");
              reset();
            }}
          >
            Clear
          </Button>
        )}
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Loading history…</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
      <ul className="divide-y divide-border">
        {data?.rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
            <span>
              <span
                className={
                  r.action === "grant_admin"
                    ? "font-medium text-primary"
                    : "font-medium text-destructive"
                }
              >
                {r.action === "grant_admin" ? "Admin granted" : "Admin removed"}
              </span>
              {" · "}
              <span className="font-medium">{r.targetEmail || "Deleted account"}</span>
              <span className="text-muted-foreground"> by {r.actorEmail || "Deleted account"}</span>
            </span>
            <time className="text-xs text-muted-foreground" dateTime={r.createdAt}>
              {new Date(r.createdAt).toLocaleString()}
            </time>
          </li>
        ))}
        {data?.rows.length === 0 && (
          <li className="py-3 text-sm text-muted-foreground">No admin changes match.</li>
        )}
      </ul>
      {data && data.total > 25 && (
        <div className="flex gap-2">
          <Button variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            variant="ghost"
            disabled={(page + 1) * 25 >= data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </Card>
  );
}

type UserRow = Awaited<ReturnType<typeof adminListUsers>>["rows"][number];

function Users({ selfId }: { selfId: string }) {
  const listFn = useServerFn(adminListUsers);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "members" | "contributors" | "admins" | "suspended">(
    "all",
  );
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, isLoading } = useQuery({
    staleTime: 30_000,
    queryKey: ["admin-users", search, filter, page],
    queryFn: () => listFn({ data: { search, filter, page } }),
  });
  return (
    <Card title={`Users${data ? ` (${data.total.toLocaleString()})` : ""}`}>
      <div className="flex flex-wrap gap-2">
        <Input
          className="min-w-0 flex-1"
          placeholder="Search by email"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <select
          aria-label="Filter users"
          className={selectClass}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as typeof filter);
            setPage(0);
          }}
        >
          <option value="all">Everyone</option>
          <option value="members">Active members</option>
          <option value="contributors">Contributors</option>
          <option value="admins">Admins</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Loading users…</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
      <ul className="divide-y divide-border">
        {data?.rows.map((u) => (
          <li key={u.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">
                  {u.name || u.email}
                  {u.id === selfId && <span className="text-muted-foreground"> (you)</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {u.email} · joined {new Date(u.createdAt).toLocaleDateString()}
                  {u.lastSignIn
                    ? ` · last seen ${new Date(u.lastSignIn).toLocaleDateString()}`
                    : ""}
                </p>
                <div className="mt-1 flex flex-wrap gap-1 text-xs">
                  {u.roles.map((r) => (
                    <span
                      key={r}
                      className="rounded-full border border-border px-2 py-0.5 capitalize"
                    >
                      {r}
                    </span>
                  ))}
                  {u.membership?.active && (
                    <span className="rounded-full border border-primary/50 px-2 py-0.5 text-primary">
                      Member{u.membership.plan ? ` · ${u.membership.plan}` : ""}
                      {u.membership.expiresAt
                        ? ` until ${new Date(u.membership.expiresAt).toLocaleDateString()}`
                        : ""}
                    </span>
                  )}
                  {u.suspended && (
                    <span className="rounded-full border border-destructive/50 px-2 py-0.5 text-destructive">
                      Suspended
                    </span>
                  )}
                  {!u.confirmed && (
                    <span className="rounded-full border border-destructive/50 px-2 py-0.5 text-destructive">
                      Unconfirmed
                    </span>
                  )}
                </div>
              </div>
              <Button
                variant="studioNav"
                size="sm"
                onClick={() => setOpen(open === u.id ? null : u.id)}
              >
                {open === u.id ? "Close" : "Manage"}
              </Button>
            </div>
            {open === u.id && <ManageUser user={u} selfId={selfId} />}
          </li>
        ))}
        {data?.rows.length === 0 && (
          <li className="py-3 text-sm text-muted-foreground">No users match.</li>
        )}
      </ul>
      {data && data.total > 25 && (
        <div className="flex gap-2">
          <Button variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            variant="ghost"
            disabled={(page + 1) * 25 >= data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </Card>
  );
}

function ManageUser({ user, selfId }: { user: UserRow; selfId: string }) {
  const update = useServerFn(adminUpdateUser);
  const qc = useQueryClient();
  const plans = useQuery({
    staleTime: 30_000,
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_plans")
        .select("*")
        .order("sort_order")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const [reason, setReason] = useState("");
  const [planId, setPlanId] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  type Action =
    | "grant_admin"
    | "revoke_admin"
    | "grant_contributor"
    | "revoke_contributor"
    | "suspend"
    | "unsuspend"
    | "set_membership"
    | "end_membership";
  async function run(action: Action, extra: { planId?: string } = {}) {
    setBusy(true);
    setMsg("");
    try {
      await update({ data: { userId: user.id, action, reason, ...extra } });
      setMsg("Saved.");
      setReason("");
      await qc.invalidateQueries({ queryKey: ["admin-users"] });
      await qc.invalidateQueries({ queryKey: ["admin-reports"] });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save.");
    }
    setBusy(false);
  }
  const confirmEmailFn = useServerFn(confirmUserEmail);
  async function runConfirm() {
    setBusy(true);
    setMsg("");
    try {
      await confirmEmailFn({ data: user.id });
      setMsg("Email confirmed.");
      await qc.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not confirm email.");
    }
    setBusy(false);
  }
  const isAdmin = user.roles.includes("admin"),
    isContrib = user.roles.includes("contributor"),
    self = user.id === selfId;
  return (
    <div className="mt-3 grid gap-4 rounded-xl border border-border p-4 md:grid-cols-3">
      <div className="space-y-2">
        {!user.confirmed && (
          <>
            <p className="text-sm font-medium">Email</p>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void runConfirm()}>
              Confirm email
            </Button>
          </>
        )}
        <p className="text-sm font-medium">Roles</p>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => void run(isContrib ? "revoke_contributor" : "grant_contributor")}
        >
          {isContrib ? "Remove contributor" : "Make contributor"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy || (isAdmin && self)}
          onClick={async () => {
            await run(isAdmin ? "revoke_admin" : "grant_admin");
            await qc.invalidateQueries({ queryKey: ["admin-audit"] });
          }}
        >
          {isAdmin ? "Remove admin" : "Make admin"}
        </Button>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Membership</p>
        <p className="text-xs text-muted-foreground">
          {user.membership?.active
            ? `Active${user.membership.plan ? ` on ${user.membership.plan}` : ""}`
            : "No active membership"}
        </p>
        <div className="flex gap-2">
          <select
            aria-label="Plan"
            className={`${selectClass} min-w-0 flex-1`}
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
          >
            <option value="">Choose plan…</option>
            {plans.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.billing_interval})
              </option>
            ))}
          </select>
          <Button
            variant="studioNav"
            size="sm"
            disabled={busy || !planId}
            onClick={() => void run("set_membership", { planId })}
          >
            Grant
          </Button>
        </div>
        {!plans.data?.length && (
          <p className="text-xs text-muted-foreground">Create a plan in the Plans tab first.</p>
        )}
        {user.membership?.active && (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => void run("end_membership")}
          >
            End membership
          </Button>
        )}
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Account</p>
        {user.suspended ? (
          <>
            <p className="text-xs text-destructive">Suspended: {user.suspended.reason}</p>
            <Button
              variant="studioNav"
              size="sm"
              disabled={busy}
              onClick={() => void run("unsuspend")}
            >
              Lift suspension
            </Button>
          </>
        ) : (
          <>
            <Textarea
              aria-label="Suspension reason"
              rows={2}
              placeholder="Reason (required to suspend)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive"
              disabled={busy || self || isAdmin || !reason.trim()}
              onClick={() => void run("suspend")}
            >
              Suspend account
            </Button>
            {(self || isAdmin) && (
              <p className="text-xs text-muted-foreground">
                {self ? "You cannot suspend yourself." : "Remove admin access before suspending."}
              </p>
            )}
          </>
        )}
      </div>
      {msg && (
        <p role="status" className="text-sm text-muted-foreground md:col-span-3">
          {msg}
        </p>
      )}
    </div>
  );
}

type PlanForm = {
  id?: string;
  name: string;
  billingInterval: BillingInterval;
  priceAmount: string;
  currency: string;
  description: string;
  features: string;
  isActive: boolean;
  sortOrder: number;
};
const blankPlan: PlanForm = {
  name: "",
  billingInterval: "monthly",
  priceAmount: "",
  currency: "KES",
  description: "",
  features: "",
  isActive: true,
  sortOrder: 0,
};

function Plans() {
  const save = useServerFn(adminSavePlan);
  const qc = useQueryClient();
  const [form, setForm] = useState<PlanForm | null>(null);
  const [msg, setMsg] = useState("");
  const plans = useQuery({
    staleTime: 30_000,
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_plans")
        .select("*")
        .order("sort_order")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  async function submit() {
    if (!form) return;
    setMsg("");
    try {
      await save({
        data: {
          id: form.id,
          name: form.name,
          billingInterval: form.billingInterval,
          priceAmount: Number(form.priceAmount || 0),
          currency: form.currency.toUpperCase(),
          description: form.description,
          features: form.features
            .split("\n")
            .map((f) => f.trim())
            .filter(Boolean),
          isActive: form.isActive,
          sortOrder: form.sortOrder,
        },
      });
      setForm(null);
      await qc.invalidateQueries({ queryKey: ["admin-plans"] });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save the plan.");
    }
  }
  return (
    <Card
      title="Subscription plans"
      action={
        !form && (
          <Button variant="studio" size="sm" onClick={() => setForm(blankPlan)}>
            New plan
          </Button>
        )
      }
    >
      <p className="text-sm text-muted-foreground">
        Set up your free, monthly, quarterly and annual plans. You can grant them to readers by hand
        from the Users tab; online checkout uses them once payments are switched on.
      </p>
      {form && (
        <form
          className="grid gap-3 rounded-xl border border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="grid gap-1 text-sm sm:col-span-2">
              Name
              <Input
                required
                maxLength={80}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="grid gap-1 text-sm">
              Billing
              <select
                className={selectClass}
                value={form.billingInterval}
                onChange={(e) =>
                  setForm({ ...form, billingInterval: e.target.value as BillingInterval })
                }
              >
                {BILLING_INTERVALS.map((b) => (
                  <option key={b} value={b} className="capitalize">
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Order
              <Input
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              />
            </label>
          </div>
          {form.billingInterval !== "free" && (
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="grid gap-1 text-sm sm:col-span-3">
                Price
                <Input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.priceAmount}
                  onChange={(e) => setForm({ ...form, priceAmount: e.target.value })}
                />
              </label>
              <label className="grid gap-1 text-sm">
                Currency
                <Input
                  maxLength={3}
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                />
              </label>
            </div>
          )}
          <label className="grid gap-1 text-sm">
            Description
            <Input
              maxLength={1000}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            What's included (one per line)
            <Textarea
              rows={3}
              value={form.features}
              onChange={(e) => setForm({ ...form, features: e.target.value })}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-primary"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Available
          </label>
          {msg && (
            <p role="alert" className="text-sm text-destructive">
              {msg}
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="studio" disabled={!form.name.trim()}>
              Save plan
            </Button>
            <Button type="button" variant="ghost" onClick={() => setForm(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      <ul className="divide-y divide-border">
        {plans.data?.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <p className="font-medium">
                {p.name}{" "}
                {!p.is_active && (
                  <span className="text-xs text-muted-foreground">(not available)</span>
                )}
              </p>
              <p className="text-xs text-muted-foreground capitalize">
                {p.billing_interval} ·{" "}
                {p.billing_interval === "free"
                  ? "Free"
                  : `${p.currency} ${Number(p.price_amount).toLocaleString()}`}
                {p.features.length ? ` · ${p.features.length} features` : ""}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setForm({
                  id: p.id,
                  name: p.name,
                  billingInterval: p.billing_interval as BillingInterval,
                  priceAmount: String(p.price_amount),
                  currency: p.currency,
                  description: p.description,
                  features: p.features.join("\n"),
                  isActive: p.is_active,
                  sortOrder: p.sort_order,
                })
              }
            >
              Edit
            </Button>
          </li>
        ))}
        {plans.data?.length === 0 && !form && (
          <li className="py-3 text-sm text-muted-foreground">No plans yet.</li>
        )}
      </ul>
    </Card>
  );
}

function Featured() {
  const save = useServerFn(adminSetFeatured);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const current = useQuery({
    staleTime: 30_000,
    queryKey: ["admin-featured"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id,title,author,kind,featured_rank")
        .not("featured_rank", "is", null)
        .order("featured_rank");
      if (error) throw error;
      return data;
    },
  });
  const results = useQuery({
    staleTime: 30_000,
    enabled: search.trim().length > 1,
    queryKey: ["admin-feature-search", search],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id,title,author,kind")
        .eq("status", "ready")
        .eq("review_status", "approved")
        .is("featured_rank", null)
        .ilike("title", ilikePattern(search.trim()))
        .limit(10);
      if (error) throw error;
      return data;
    },
  });
  const ids = current.data?.map((b) => b.id) ?? [];
  async function apply(next: string[]) {
    setMsg("");
    try {
      await save({ data: { bookIds: next } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-featured"] }),
        qc.invalidateQueries({ queryKey: ["admin-feature-search"] }),
        qc.invalidateQueries({ queryKey: ["featured-books"] }),
      ]);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not update featured books.");
    }
  }
  const move = (i: number, d: -1 | 1) => {
    const n = [...ids];
    [n[i], n[i + d]] = [n[i + d]!, n[i]!];
    void apply(n);
  };
  return (
    <Card title="Featured on the homepage">
      <p className="text-sm text-muted-foreground">
        Choose up to 12 published books for the “Featured Today” section of the homepage. Until you
        pick any, the homepage shows the sample books.
      </p>
      {msg && (
        <p role="alert" className="text-sm text-destructive">
          {msg}
        </p>
      )}
      <ol className="divide-y divide-border rounded-xl border border-border">
        {current.data?.map((b, i) => (
          <li key={b.id} className="flex items-center gap-2 p-3">
            <span className="w-5 text-sm text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium">{b.title}</span>
              <span className="text-sm text-muted-foreground">
                {" "}
                · {b.kind === "audiobook" ? "Audiobook" : "Ebook"}
              </span>
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Move up"
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUp className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Move down"
              disabled={i === ids.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Stop featuring ${b.title}`}
              onClick={() => void apply(ids.filter((x) => x !== b.id))}
            >
              <X className="size-4" />
            </Button>
          </li>
        ))}
        {current.data?.length === 0 && (
          <li className="p-3 text-sm text-muted-foreground">No books featured yet.</li>
        )}
      </ol>
      <Input
        placeholder="Search published books to feature"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <ul className="divide-y divide-border">
        {results.data?.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-2 py-2">
            <span className="min-w-0 truncate">
              {b.title}
              <span className="text-sm text-muted-foreground">
                {" "}
                · {b.author || "Unknown author"}
              </span>
            </span>
            <Button
              variant="studioNav"
              size="sm"
              disabled={ids.length >= 12}
              onClick={() => void apply([...ids, b.id])}
            >
              Feature
            </Button>
          </li>
        ))}
        {results.data?.length === 0 && (
          <li className="py-2 text-sm text-muted-foreground">No published books match.</li>
        )}
      </ul>
    </Card>
  );
}

function Payments() {
  return (
    <Card title="Payments">
      <p className="text-sm text-muted-foreground">
        Online payments are not switched on yet, so there is no payment history, receipts or refunds
        to show. Memberships you grant by hand in the Users tab work now.
      </p>
      <p className="text-sm text-muted-foreground">
        When you're ready, ask to switch on payments (card, and M-Pesa with your Safaricom details)
        — payment history, failed payments and renewals will then appear here and in Reports.
      </p>
    </Card>
  );
}
