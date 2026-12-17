import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const applySchema = z.object({
  message: z.string().min(10).max(2000),
});

export const applyAsContributor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => applySchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: existing } = await supabaseAdmin
      .from("contributor_applications")
      .select("status")
      .eq("user_id", context.userId)
      .maybeSingle();

    if (existing) {
      if (existing.status === "pending") throw new Error("You already have a pending application.");
      if (existing.status === "approved") throw new Error("You are already a contributor.");
    }

    const { error } = await supabaseAdmin.from("contributor_applications").upsert(
      {
        user_id: context.userId,
        message: data.message,
        status: "pending",
        created_at: new Date().toISOString(),
        reviewed_at: null,
      },
      { onConflict: "user_id" },
    );
    if (error) throw error;

    return { ok: true };
  });

export const myContributorStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await supabaseAdmin
      .from("contributor_applications")
      .select("status, message, created_at, reviewed_at")
      .eq("user_id", context.userId)
      .maybeSingle();

    const { data: roleRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "contributor")
      .maybeSingle();

    return {
      application: data ?? null,
      isContributor: Boolean(roleRow),
    };
  });
