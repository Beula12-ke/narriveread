import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const checkoutSchema = z.object({
  bookId: z.string().uuid().optional(),
  planId: z.string().uuid().optional(),
  amount: z.number().nonnegative(),
  currency: z.string().length(3).default("KES"),
});

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const createCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => checkoutSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (!data.bookId && !data.planId) throw new Error("Nothing to purchase");

    const db = await adminDb();

    let expectedAmount = 0;
    if (data.planId) {
      const { data: plan, error } = await db
        .from("subscription_plans")
        .select("price_amount, is_active")
        .eq("id", data.planId)
        .maybeSingle();
      if (error || !plan || !plan.is_active) throw new Error("Plan not available");
      expectedAmount = Number(plan.price_amount);
    } else if (data.bookId) {
      const { data: book, error } = await db
        .from("books")
        .select("status, review_status")
        .eq("id", data.bookId)
        .maybeSingle();
      if (error || !book || book.status !== "ready" || book.review_status !== "approved")
        throw new Error("Book not available");
      expectedAmount = data.amount;
    }

    if (Math.abs(expectedAmount - data.amount) > 0.01) {
      throw new Error("Price mismatch");
    }

    const { data: row, error: insErr } = await db
      .from("purchases")
      .insert({
        user_id: context.userId,
        book_id: data.bookId ?? null,
        plan_id: data.planId ?? null,
        amount: data.amount,
        currency: data.currency,
        status: "pending",
        provider: "manual",
      })
      .select("id")
      .single();

    if (insErr) throw insErr;

    return {
      purchaseId: row.id,
      checkoutUrl: `/checkout/pending/${row.id}`,
    };
  });

export const confirmPurchase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((id: string) => z.string().uuid().parse(id))
  .handler(async ({ data: purchaseId, context }) => {
    const db = await adminDb();

    const { data: purchase, error: pErr } = await db
      .from("purchases")
      .select("id, user_id, plan_id, book_id, status")
      .eq("id", purchaseId)
      .maybeSingle();
    if (pErr || !purchase) throw new Error("Purchase not found");
    if (purchase.user_id !== context.userId) throw new Error("Not your purchase");
    if (purchase.status === "paid") return { ok: true };

    const { error: uErr } = await db
      .from("purchases")
      .update({ status: "paid", paid_at: new Date().toISOString() })
      .eq("id", purchaseId);
    if (uErr) throw uErr;

    if (purchase.plan_id) {
      const { data: plan } = await db
        .from("subscription_plans")
        .select("billing_interval")
        .eq("id", purchase.plan_id)
        .maybeSingle();

      const days =
        plan?.billing_interval === "annual"
          ? 365
          : plan?.billing_interval === "quarterly"
            ? 90
            : plan?.billing_interval === "monthly"
              ? 30
              : null;

      await db.from("memberships").upsert({
        user_id: context.userId,
        status: "active",
        plan_id: purchase.plan_id,
        expires_at: days ? new Date(Date.now() + days * 86400000).toISOString() : null,
        source: "purchase",
        updated_at: new Date().toISOString(),
      });
    }

    return { ok: true };
  });
