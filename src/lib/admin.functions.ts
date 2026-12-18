import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getRoles, type Ctx } from "@/lib/library.functions";
import {
  BILLING_INTERVALS,
  canRevokeAdmin,
  canSuspend,
  membershipExpiry,
} from "@/lib/library-rules";

const uuid = z.string().uuid();
const BAN_FOREVER = "876000h"; // ~100 years

async function adminDb(ctx: Ctx) {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"])
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not set. Add the service_role key from Supabase " +
        "(Project Settings > API) to .env.local, then restart the dev server.",
    );
  if (!(await getRoles(ctx)).admin) throw new Error("Only administrators can do this.");
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
type Db = Awaited<ReturnType<typeof adminDb>>;

type AuthUser = {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  created_at: string;
  last_sign_in_at?: string | null;
};
async function allUsers(db: Db): Promise<AuthUser[]> {
  const out: AuthUser[] = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    out.push(...(data.users as AuthUser[]));
    if (data.users.length < 1000) break;
  }
  return out;
}

async function countRows(q: PromiseLike<{ count: number | null }>) {
  return (await q).count ?? 0;
}

export const adminReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const now = Date.now(),
      d30 = new Date(now - 30 * 864e5).toISOString(),
      d7 = now - 7 * 864e5;
    const nowIso = new Date().toISOString();
    const users = await allUsers(db);
    const [
      members,
      admins,
      contributors,
      suspended,
      pendingReviews,
      pendingApps,
      recentUploads,
      listeners,
    ] = await Promise.all([
      countRows(
        db
          .from("memberships")
          .select("user_id", { count: "exact", head: true })
          .eq("status", "active")
          .or(`expires_at.is.null,expires_at.gt.${nowIso}`),
      ),
      countRows(
        db.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin"),
      ),
      countRows(
        db
          .from("user_roles")
          .select("id", { count: "exact", head: true })
          .eq("role", "contributor"),
      ),
      countRows(db.from("account_suspensions").select("user_id", { count: "exact", head: true })),
      countRows(
        db
          .from("books")
          .select("id", { count: "exact", head: true })
          .eq("review_status", "pending"),
      ),
      countRows(
        db
          .from("contributor_applications")
          .select("user_id", { count: "exact", head: true })
          .eq("status", "pending"),
      ),
      countRows(
        db.from("books").select("id", { count: "exact", head: true }).gte("created_at", d30),
      ),
      countRows(
        db
          .from("listening_progress")
          .select("user_id", { count: "exact", head: true })
          .gte("updated_at", d30),
      ),
    ]);

    const books = { ebooks: 0, audiobooks: 0, published: 0, drafts: 0, failed: 0, hidden: 0 };
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from("books")
        .select("kind, status, review_status")
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const b of data ?? []) {
        if (b.kind === "audiobook") books.audiobooks++;
        else books.ebooks++;
        if (b.status === "archived") books.hidden++;
        else if (b.status === "failed") books.failed++;
        else if (b.status === "ready" && b.review_status === "approved") books.published++;
        else books.drafts++;
      }
      if (!data || data.length < 1000) break;
    }

    // Most-saved books across all readers' lists
    const saves = new Map<string, number>();
    for (let from = 0; from < 50000; from += 1000) {
      const { data } = await db
        .from("reading_list_items")
        .select("book_id")
        .range(from, from + 999);
      for (const r of data ?? []) saves.set(r.book_id, (saves.get(r.book_id) ?? 0) + 1);
      if (!data || data.length < 1000) break;
    }
    const top = [...saves.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    const { data: topBooks } = top.length
      ? await db
          .from("books")
          .select("id, title, author, kind")
          .in(
            "id",
            top.map(([id]) => id),
          )
      : { data: [] };
    const byId = new Map((topBooks ?? []).map((b) => [b.id, b]));

    return {
      users: {
        total: users.length,
        new30: users.filter((u) => u.created_at >= d30).length,
        new7: users.filter((u) => Date.parse(u.created_at) >= d7).length,
        activeMembers: members,
        admins,
        contributors,
        suspended,
      },
      books,
      pendingReviews,
      pendingApps,
      recentUploads,
      listeners30: listeners,
      popular: top.map(([id, count]) => ({
        id,
        count,
        title: byId.get(id)?.title ?? "Removed book",
        author: byId.get(id)?.author ?? "",
        kind: byId.get(id)?.kind ?? "ebook",
      })),
    };
  });

export const adminListUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        search: z.string().trim().max(200).default(""),
        page: z.number().int().min(0).max(1000).default(0),
        filter: z.enum(["all", "members", "contributors", "admins", "suspended"]).default("all"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const [users, roles, suspensions, memberships] = await Promise.all([
      allUsers(db),
      db.from("user_roles").select("user_id, role"),
      db.from("account_suspensions").select("user_id, reason, created_at"),
      db
        .from("memberships")
        .select("user_id, status, expires_at, plan_id, subscription_plans(name)"),
    ]);
    const roleMap = new Map<string, string[]>();
    for (const r of roles.data ?? [])
      roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);
    const susp = new Map((suspensions.data ?? []).map((s) => [s.user_id, s]));
    const mem = new Map((memberships.data ?? []).map((m) => [m.user_id, m]));
    const now = Date.now();
    const isMember = (id: string) => {
      const m = mem.get(id);
      return Boolean(
        m && m.status === "active" && (!m.expires_at || Date.parse(m.expires_at) > now),
      );
    };

    const q = data.search.toLowerCase();
    let list = users.filter((u) => !q || (u.email ?? "").toLowerCase().includes(q));
    if (data.filter === "members") list = list.filter((u) => isMember(u.id));
    if (data.filter === "contributors")
      list = list.filter((u) => roleMap.get(u.id)?.includes("contributor"));
    if (data.filter === "admins") list = list.filter((u) => roleMap.get(u.id)?.includes("admin"));
    if (data.filter === "suspended") list = list.filter((u) => susp.has(u.id));
    list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const pageRows = list.slice(data.page * 25, data.page * 25 + 25);
    const { data: profiles } = pageRows.length
      ? await db
          .from("profiles")
          .select("id, display_name")
          .in(
            "id",
            pageRows.map((u) => u.id),
          )
      : { data: [] };
    const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
    return {
      total: list.length,
      rows: pageRows.map((u) => {
        const m = mem.get(u.id);
        const plan = m?.subscription_plans as { name: string } | null | undefined;
        return {
          id: u.id,
          email: u.email ?? "",
          name: names.get(u.id) ?? "",
          createdAt: u.created_at,
          lastSignIn: u.last_sign_in_at ?? null,
          roles: roleMap.get(u.id) ?? [],
          confirmed: Boolean(u.email_confirmed_at),
          suspended: susp.get(u.id) ?? null,
          membership: m
            ? {
                status: m.status,
                expiresAt: m.expires_at,
                active: isMember(u.id),
                plan: plan?.name ?? "",
              }
            : null,
        };
      }),
    };
  });

export const adminUpdateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        userId: uuid,
        action: z.enum([
          "grant_admin",
          "revoke_admin",
          "grant_contributor",
          "revoke_contributor",
          "suspend",
          "unsuspend",
          "set_membership",
          "end_membership",
        ]),
        reason: z.string().trim().max(500).default(""),
        planId: uuid.optional(),
        expiresAt: z.string().datetime().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { userId, action } = data;
    const { data: targetRoles } = await db.from("user_roles").select("role").eq("user_id", userId);
    const targetIsAdmin = (targetRoles ?? []).some((r) => r.role === "admin");
    const fail = (e: { message: string } | null) => {
      if (e) throw new Error(e.message);
    };

    const logAdminChange = async (kind: "grant_admin" | "revoke_admin") => {
      const [actor, target] = await Promise.all([
        db.auth.admin.getUserById(context.userId),
        db.auth.admin.getUserById(userId),
      ]);
      fail(
        (
          await db.from("admin_audit_log").insert({
            action: kind,
            actor_id: context.userId,
            actor_email: actor.data.user?.email ?? "",
            target_id: userId,
            target_email: target.data.user?.email ?? "",
          })
        ).error,
      );
    };

    if (action === "grant_admin" || action === "grant_contributor") {
      fail(
        (
          await db
            .from("user_roles")
            .upsert(
              { user_id: userId, role: action === "grant_admin" ? "admin" : "contributor" },
              { onConflict: "user_id,role", ignoreDuplicates: true },
            )
        ).error,
      );
      if (action === "grant_admin" && !targetIsAdmin) await logAdminChange("grant_admin");
    } else if (action === "revoke_admin") {
      const { count } = await db
        .from("user_roles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");
      if (!canRevokeAdmin(context.userId, userId, count ?? 0))
        throw new Error("You cannot remove your own admin access or the last remaining admin.");
      fail((await db.from("user_roles").delete().eq("user_id", userId).eq("role", "admin")).error);
      if (targetIsAdmin) await logAdminChange("revoke_admin");
    } else if (action === "revoke_contributor") {
      fail(
        (await db.from("user_roles").delete().eq("user_id", userId).eq("role", "contributor"))
          .error,
      );
    } else if (action === "suspend") {
      if (!canSuspend(context.userId, { id: userId, isAdmin: targetIsAdmin }))
        throw new Error(
          "You cannot suspend yourself or another admin. Remove their admin access first.",
        );
      if (!data.reason) throw new Error("Add a reason for the suspension.");
      fail(
        (
          await db
            .from("account_suspensions")
            .upsert({ user_id: userId, reason: data.reason, suspended_by: context.userId })
        ).error,
      );
      fail((await db.auth.admin.updateUserById(userId, { ban_duration: BAN_FOREVER })).error);
    } else if (action === "unsuspend") {
      fail((await db.auth.admin.updateUserById(userId, { ban_duration: "none" })).error);
      fail((await db.from("account_suspensions").delete().eq("user_id", userId)).error);
    } else if (action === "set_membership") {
      if (!data.planId) throw new Error("Choose a plan.");
      const { data: plan } = await db
        .from("subscription_plans")
        .select("id, billing_interval")
        .eq("id", data.planId)
        .maybeSingle();
      if (!plan) throw new Error("That plan no longer exists.");
      const expires =
        data.expiresAt !== undefined
          ? data.expiresAt
          : (membershipExpiry(
              plan.billing_interval as (typeof BILLING_INTERVALS)[number],
              new Date(),
            )?.toISOString() ?? null);
      fail(
        (
          await db.from("memberships").upsert({
            user_id: userId,
            status: "active",
            plan_id: plan.id,
            expires_at: expires,
            source: "manual",
            notes: data.reason,
            updated_at: new Date().toISOString(),
          })
        ).error,
      );
    } else if (action === "end_membership") {
      fail(
        (
          await db
            .from("memberships")
            .update({ status: "cancelled", updated_at: new Date().toISOString() })
            .eq("user_id", userId)
        ).error,
      );
    }
    return { ok: true };
  });

export const adminAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        action: z.enum(["all", "grant_admin", "revoke_admin"]).default("all"),
        search: z.string().trim().max(200).default(""),
        from: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .or(z.literal(""))
          .default(""),
        to: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .or(z.literal(""))
          .default(""),
        page: z.number().int().min(0).max(1000).default(0),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    let q = db
      .from("admin_audit_log")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });
    if (data.action !== "all") q = q.eq("action", data.action);
    if (data.search) {
      const term = data.search.replace(/[%_,()*\\]/g, "");
      if (term) q = q.or(`actor_email.ilike.%${term}%,target_email.ilike.%${term}%`);
    }
    if (data.from) q = q.gte("created_at", `${data.from}T00:00:00Z`);
    if (data.to)
      q = q.lt(
        "created_at",
        new Date(Date.parse(`${data.to}T00:00:00Z`) + 86_400_000).toISOString(),
      );
    const { data: rows, count, error } = await q.range(data.page * 25, data.page * 25 + 24);
    if (error) throw new Error(error.message);
    return {
      total: count ?? 0,
      rows: (rows ?? []).map((r) => ({
        id: r.id,
        action: r.action as "grant_admin" | "revoke_admin",
        actorEmail: r.actor_email,
        targetEmail: r.target_email,
        createdAt: r.created_at,
      })),
    };
  });

const planInput = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1).max(80),
  billingInterval: z.enum(BILLING_INTERVALS),
  priceAmount: z.number().min(0).max(10_000_000),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default("KES"),
  description: z.string().trim().max(1000).default(""),
  features: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export const adminSavePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => planInput.parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const row = {
      name: data.name,
      billing_interval: data.billingInterval,
      price_amount: data.billingInterval === "free" ? 0 : data.priceAmount,
      currency: data.currency,
      description: data.description,
      features: data.features,
      is_active: data.isActive,
      sort_order: data.sortOrder,
      updated_at: new Date().toISOString(),
    };
    const { error } = data.id
      ? await db.from("subscription_plans").update(row).eq("id", data.id)
      : await db.from("subscription_plans").insert(row);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetFeatured = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ bookIds: z.array(uuid).max(12) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    if (data.bookIds.length) {
      const { data: ok } = await db
        .from("books")
        .select("id")
        .in("id", data.bookIds)
        .eq("status", "ready")
        .eq("review_status", "approved");
      if ((ok ?? []).length !== new Set(data.bookIds).size)
        throw new Error("Only published books can be featured.");
    }
    const { error } = await db
      .from("books")
      .update({ featured_rank: null })
      .not("featured_rank", "is", null);
    if (error) throw new Error(error.message);
    await Promise.all(
      data.bookIds.map((id, i) =>
        db
          .from("books")
          .update({ featured_rank: i + 1 })
          .eq("id", id),
      ),
    );
    return { ok: true };
  });

export const confirmUserEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => uuid.parse(d))
  .handler(async ({ data: userId, context }) => {
    const db = await adminDb(context);
    const { error } = await db.auth.admin.updateUserById(userId, { email_confirm: true });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Review queue — books pending admin review
// ---------------------------------------------------------------------------
export const listPendingBooks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { data, error } = await db
      .from("books")
      .select(
        "id,title,author,description,kind,format,category,language,cover_url,file_size,uploaded_by,submitted_at,review_status,review_note,status,created_at",
      )
      .eq("review_status", "pending")
      .order("submitted_at", { ascending: true, nullsFirst: true });
    if (error) throw error;
    return data ?? [];
  });

// ---------------------------------------------------------------------------
// Approve or reject a book
// ---------------------------------------------------------------------------
const reviewSchema = z.object({
  bookId: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
  note: z.string().max(2000).optional(),
});

export const reviewBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => reviewSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);

    const { data: book, error: bErr } = await db
      .from("books")
      .select("id, title, uploaded_by")
      .eq("id", data.bookId)
      .maybeSingle();
    if (bErr || !book) throw new Error("Book not found");

    const updates =
      data.decision === "approve"
        ? { review_status: "approved", review_note: "", status: "ready" }
        : { review_status: "rejected", review_note: data.note ?? "" };

    const { error: uErr } = await db.from("books").update(updates).eq("id", data.bookId);
    if (uErr) throw uErr;

    const { data: actor } = await db.auth.getUser();
    // @ts-expect-error moderation_actions not in generated types
    const modActions = db.from("moderation_actions") as unknown as {
      insert: (data: Record<string, unknown>) => Promise<unknown>;
    };
    await modActions.insert({
      actor_id: actor.user?.id ?? "00000000-0000-0000-0000-000000000000",
      actor_email: actor.user?.email ?? "",
      target_type: "book",
      target_id: data.bookId,
      action: data.decision,
      note: data.note ?? "",
    });

    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Archive / restore / feature / unfeature
// ---------------------------------------------------------------------------
const moderateSchema = z.object({
  bookId: z.string().uuid(),
  action: z.enum(["archive", "restore", "feature", "unfeature"]),
});

export const moderateBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => moderateSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);

    const updates: Partial<{
      status: string;
      featured_rank: number | null;
    }> = {};
    if (data.action === "archive") updates.status = "archived";
    if (data.action === "restore") updates.status = "ready";
    if (data.action === "feature") {
      const { count } = await db
        .from("books")
        .select("*", { count: "exact", head: true })
        .not("featured_rank", "is", null);
      updates.featured_rank = (count ?? 0) + 1;
    }
    if (data.action === "unfeature") updates.featured_rank = null;

    const { error } = await db.from("books").update(updates).eq("id", data.bookId);
    if (error) throw error;

    const { data: actor } = await db.auth.getUser();
    const actionMap: Record<string, string> = {
      archive: "archive",
      restore: "restore",
      feature: "approve",
      unfeature: "reject",
    };
    const noteMap: Record<string, string> = {
      archive: "archive",
      restore: "restore",
      feature: "featured on homepage",
      unfeature: "removed from featured",
    };
    // @ts-expect-error moderation_actions not in generated types
    const modActions = db.from("moderation_actions") as unknown as {
      insert: (data: Record<string, unknown>) => Promise<unknown>;
    };
    await modActions.insert({
      actor_id: actor.user?.id ?? "00000000-0000-0000-0000-000000000000",
      actor_email: actor.user?.email ?? "",
      target_type: "book",
      target_id: data.bookId,
      action: actionMap[data.action],
      note: noteMap[data.action],
    });

    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Bulk approve / reject
// ---------------------------------------------------------------------------
const bulkSchema = z.object({
  bookIds: z.array(z.string().uuid()).min(1).max(50),
  decision: z.enum(["approve", "reject"]),
  note: z.string().max(2000).optional(),
});

export const bulkReviewBooks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => bulkSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);

    const updates =
      data.decision === "approve"
        ? { review_status: "approved", review_note: "", status: "ready" }
        : { review_status: "rejected", review_note: data.note ?? "" };

    const { error } = await db.from("books").update(updates).in("id", data.bookIds);
    if (error) throw error;

    const { data: actor } = await db.auth.getUser();
    const rows = data.bookIds.map((id) => ({
      actor_id: actor.user?.id ?? "00000000-0000-0000-0000-000000000000",
      actor_email: actor.user?.email ?? "",
      target_type: "book",
      target_id: id,
      action: data.decision,
      note: data.note ?? "",
    }));
    // @ts-expect-error moderation_actions not in generated types
    const modActions = db.from("moderation_actions") as unknown as {
      insert: (data: Record<string, unknown>[]) => Promise<unknown>;
    };
    await modActions.insert(rows);

    return { ok: true, count: data.bookIds.length };
  });

// ---------------------------------------------------------------------------
// Contributor applications — list pending + approve/reject
// ---------------------------------------------------------------------------
export const listContributorApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { data: apps, error } = await db
      .from("contributor_applications")
      .select("user_id, message, status, created_at, reviewed_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    if (!apps || apps.length === 0) return [];

    // enrich with emails
    const ids = apps.map((a) => a.user_id);
    const { data: usersPage } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
    const emailById = new Map<string, string>();
    for (const u of usersPage?.users ?? []) emailById.set(u.id, u.email ?? "");

    return apps.map((a) => ({
      ...a,
      email: emailById.get(a.user_id) ?? "",
    }));
  });

const decisionSchema = z.object({
  userId: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
  note: z.string().max(2000).optional(),
});

export const reviewContributorApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => decisionSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);

    const now = new Date().toISOString();
    const status = data.decision === "approve" ? "approved" : "rejected";

    const { error: uErr } = await db
      .from("contributor_applications")
      .update({ status, reviewed_at: now })
      .eq("user_id", data.userId);
    if (uErr) throw uErr;

    if (data.decision === "approve") {
      await db
        .from("user_roles")
        .upsert({ user_id: data.userId, role: "contributor" }, { onConflict: "user_id,role" });
    }

    const { data: actor } = await db.auth.getUser();
    // @ts-expect-error moderation_actions not in generated types
    const modActions = db.from("moderation_actions") as unknown as {
      insert: (data: Record<string, unknown>) => Promise<unknown>;
    };
    await modActions.insert({
      actor_id: actor.user?.id ?? "00000000-0000-0000-0000-000000000000",
      actor_email: actor.user?.email ?? "",
      target_type: "contributor_application",
      target_id: data.userId,
      action: data.decision === "approve" ? "approve" : "reject",
      note: data.note ?? "",
    });

    return { ok: true };
  });

// ---------------------------------------------------------------------------
// CSV Import
// ---------------------------------------------------------------------------
import { parseCsv } from "./import-rules";

const importSchema = z.object({
  csv: z.string().min(1).max(500_000),
});

export const importBooksCsv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => importSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);

    const parsed = parseCsv(data.csv);
    const good = parsed.filter((p) => p.ok) as Extract<(typeof parsed)[number], { ok: true }>[];
    const bad = parsed.filter((p) => !p.ok);

    if (good.length === 0) {
      return {
        ok: false,
        inserted: 0,
        failed: bad.length,
        errors: bad.slice(0, 20),
      };
    }

    const { data: actor } = await db.auth.getUser();
    const actorId = actor.user?.id ?? "00000000-0000-0000-0000-000000000000";

    const rows = good.map((g, i) => ({
      title: g.row.title,
      author: g.row.author ?? "",
      description: g.row.description ?? "",
      language: g.row.language ?? "",
      isbn: g.row.isbn ?? "",
      tags: (g.row.tags ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      format: g.row.format ?? "pdf",
      kind: g.row.kind ?? "ebook",
      category: g.row.category ?? "",
      cover_url: g.row.cover_url ?? "",
      file_size: 0,
      sha256: crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, ""),
      storage_path: `draft/${crypto.randomUUID()}`,
      status: "uploading" as const,
      review_status: "pending" as const,
      uploaded_by: actorId,
      submitted_at: new Date().toISOString(),
    }));

    const { error: insErr, count } = await db.from("books").insert(rows, { count: "exact" });
    if (insErr) {
      return {
        ok: false,
        inserted: 0,
        failed: rows.length + bad.length,
        errors: [{ line: 0, error: insErr.message }],
      };
    }

    return {
      ok: true,
      inserted: count ?? rows.length,
      failed: bad.length,
      errors: bad.slice(0, 20),
    };
  });

// ===========================================================================
// Edit / delete books — admin or owner (if draft/pending)
// ===========================================================================

const updateBookSchema = z.object({
  bookId: z.string().uuid(),
  title: z.string().min(1).max(300).optional(),
  author: z.string().max(200).optional(),
  description: z.string().max(10000).optional(),
  category: z.string().max(60).optional(),
  language: z.string().max(60).optional(),
  isbn: z.string().max(40).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  cover_url: z.string().max(1000).optional(),
  kind: z.enum(["ebook", "audiobook"]).optional(),
  format: z.enum(["pdf", "epub", "audio"]).optional(),
});

export const updateBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => updateBookSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const roles = await getRoles({ supabase: context.supabase, userId: context.userId });
    const isAdmin = Boolean(roles.admin);

    const { data: book, error: bErr } = await supabaseAdmin
      .from("books")
      .select("id, uploaded_by, review_status, status")
      .eq("id", data.bookId)
      .maybeSingle();
    if (bErr || !book) throw new Error("Book not found");

    const isOwner = book.uploaded_by === context.userId;
    const canEdit = isAdmin || (isOwner && book.review_status !== "approved");
    if (!canEdit) throw new Error("Not allowed to edit this book");

    const { bookId, ...updates } = data;
    if (Object.keys(updates).length === 0) return { ok: true };

    const cleanUpdates = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined),
    );

    const { error } = await supabaseAdmin
      .from("books")
      .update({ ...cleanUpdates, updated_at: new Date().toISOString() })
      .eq("id", bookId);
    if (error) throw error;

    return { ok: true };
  });

// ---------------------------------------------------------------------------

const deleteBookSchema = z.object({ bookId: z.string().uuid() });

export const deleteBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => deleteBookSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const roles = await getRoles({ supabase: context.supabase, userId: context.userId });
    const isAdmin = Boolean(roles.admin);

    const { data: book } = await supabaseAdmin
      .from("books")
      .select("id, uploaded_by, review_status, cover_url, storage_path")
      .eq("id", data.bookId)
      .maybeSingle();
    if (!book) throw new Error("Book not found");

    const isOwner = book.uploaded_by === context.userId;
    const canDelete = isAdmin || (isOwner && book.review_status !== "approved");
    if (!canDelete) throw new Error("Not allowed to delete this book");

    // Remove cover from storage if present
    if (book.cover_url) {
      await supabaseAdmin.storage.from("book-covers").remove([book.cover_url]).catch(() => {});
    }

    // Delete the row (cascades to chapters, ratings, progress, list items)
    const { error } = await supabaseAdmin.from("books").delete().eq("id", data.bookId);
    if (error) throw error;

    // Audit log
    const { data: actor } = await supabaseAdmin.auth.getUser();
    // @ts-expect-error moderation_actions not in generated types
    const modActions = supabaseAdmin.from("moderation_actions") as unknown as {
      insert: (data: Record<string, unknown>) => Promise<unknown>;
    };
    await modActions.insert({
      actor_id: actor.user?.id ?? "00000000-0000-0000-0000-000000000000",
      actor_email: actor.user?.email ?? "",
      target_type: "book",
      target_id: data.bookId,
      action: "archive",
      note: "deleted",
    });

    return { ok: true };
  });

// ---------------------------------------------------------------------------
// My submissions — books uploaded by the current user
// ---------------------------------------------------------------------------

export const mySubmissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("books")
      .select("id,title,author,cover_url,kind,status,review_status,review_note,created_at,updated_at,submitted_at")
      .eq("uploaded_by", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  });
