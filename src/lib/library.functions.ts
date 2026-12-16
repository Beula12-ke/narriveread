import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { signToken, storageConfig, verifyToken } from "@/lib/library-signing";
import { initialReviewStatus } from "@/lib/library-rules";

export const CHUNK_BYTES = 4 * 1024 * 1024; // must stay below PHP post_max_size on cPanel
export const MAX_BOOK_BYTES = 1024 * 1024 * 1024; // 1 GB per file

export type Ctx = { supabase: SupabaseClient<Database>; userId: string };

/** Roles are read through the caller's own session (has_role is callable by signed-in users). */
export async function getRoles({ supabase, userId }: Ctx) {
  const [a, c] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "contributor" }),
  ]);
  return { admin: Boolean(a.data), contributor: Boolean(c.data) };
}

async function assertAdmin(ctx: Ctx) {
  if (!(await getRoles(ctx)).admin) throw new Error("Only library admins can do this.");
}

export async function assertUploader(ctx: Ctx) {
  const roles = await getRoles(ctx);
  if (!roles.admin && !roles.contributor)
    throw new Error("Only approved contributors and admins can upload.");
  return roles;
}

export const coverPath = z
  .string()
  .regex(/^([0-9a-f-]{36}\/[\w.-]{1,120})?$/)
  .default("");

export const meta = z.object({
  title: z.string().trim().min(1).max(300),
  author: z.string().trim().max(200).default(""),
  description: z.string().trim().max(5000).default(""),
  language: z.string().trim().max(40).default(""),
  isbn: z.string().trim().max(20).default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  category: z.string().trim().max(60).default(""),
  coverUrl: coverPath,
});

export function metaFields(d: z.infer<typeof meta>) {
  return {
    title: d.title,
    author: d.author,
    description: d.description,
    language: d.language,
    isbn: d.isbn,
    tags: d.tags,
    category: d.category,
    cover_url: d.coverUrl,
  };
}

export const checkDuplicates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z.object({ hashes: z.array(z.string().regex(/^[a-f0-9]{64}$/)).max(500) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const roles = await assertUploader(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("books")
      .select("sha256, title, status, uploaded_by")
      .in("sha256", data.hashes);
    if (error) throw new Error(error.message);
    // Contributors only learn titles of their own books.
    return (rows ?? []).map((r) => ({
      sha256: r.sha256,
      status: r.status,
      title: roles.admin || r.uploaded_by === context.userId ? r.title : "an existing library book",
      mine: r.uploaded_by === context.userId,
    }));
  });

export const createUploadTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    meta
      .extend({
        format: z.enum(["pdf", "epub"]),
        fileSize: z.number().int().positive().max(MAX_BOOK_BYTES),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
        filename: z.string().max(255),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const roles = await assertUploader(context);
    const { baseUrl, secret } = storageConfig();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const fields = { ...metaFields(data), original_filename: data.filename };

    const { data: existing } = await supabaseAdmin
      .from("books")
      .select("*")
      .eq("sha256", data.sha256)
      .maybeSingle();
    let book = existing;
    if (
      existing &&
      (existing.status === "ready" ||
        existing.status === "archived" ||
        (!roles.admin && existing.uploaded_by !== context.userId))
    ) {
      return {
        duplicate: true as const,
        title:
          roles.admin || existing.uploaded_by === context.userId
            ? existing.title
            : "an existing library book",
      };
    }
    if (existing) {
      if (existing.file_size !== data.fileSize || existing.format !== data.format)
        throw new Error("This file conflicts with an earlier upload record.");
      const { data: upd, error } = await supabaseAdmin
        .from("books")
        .update({ ...fields, status: "uploading", updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      book = upd;
    } else {
      const id = crypto.randomUUID();
      const { data: ins, error } = await supabaseAdmin
        .from("books")
        .insert({
          id,
          ...fields,
          format: data.format,
          file_size: data.fileSize,
          sha256: data.sha256,
          kind: "ebook",
          review_status: initialReviewStatus(roles.admin),
          storage_path: `${id.slice(0, 2)}/${id}.${data.format}`,
          uploaded_by: context.userId,
        })
        .select()
        .single();
      if (error)
        throw new Error(
          error.code === "23505" ? "This book is already in the library." : error.message,
        );
      book = ins;
    }
    const chunks = Math.ceil(data.fileSize / CHUNK_BYTES);
    const token = await signToken(
      {
        v: 1,
        act: "upload",
        bid: book!.id,
        path: book!.storage_path,
        size: data.fileSize,
        sha: data.sha256,
        fmt: data.format,
        cs: CHUNK_BYTES,
        chunks,
        exp: Math.floor(Date.now() / 1000) + 6 * 3600,
      },
      secret,
    );
    return {
      duplicate: false as const,
      bookId: book!.id as string,
      uploadUrl: `${baseUrl}/upload.php`,
      token,
      chunkSize: CHUNK_BYTES,
      chunks,
    };
  });

async function ownBookRow(ctx: Ctx, bookId: string) {
  const roles = await assertUploader(ctx);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: book } = await supabaseAdmin
    .from("books")
    .select("*")
    .eq("id", bookId)
    .maybeSingle();
  if (!book || (!roles.admin && book.uploaded_by !== ctx.userId))
    throw new Error("Book not found.");
  return { book, supabaseAdmin };
}

export const completeUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z.object({ bookId: z.string().uuid(), receipt: z.string().max(2000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { book, supabaseAdmin } = await ownBookRow(context, data.bookId);
    const { secret } = storageConfig();
    const r = await verifyToken(data.receipt, secret);
    if (!r || r["act"] !== "receipt" || r["bid"] !== data.bookId)
      throw new Error("The storage server receipt could not be verified.");
    if (
      book.sha256 !== r["sha"] ||
      book.file_size !== r["size"] ||
      book.storage_path !== r["path"]
    ) {
      throw new Error("The stored file does not match the book record.");
    }
    const { error } = await supabaseAdmin
      .from("books")
      .update({ status: "ready", updated_at: new Date().toISOString() })
      .eq("id", data.bookId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markUploadFailed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ bookId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await ownBookRow(context, data.bookId);
    await supabaseAdmin
      .from("books")
      .update({ status: "failed" })
      .eq("id", data.bookId)
      .eq("status", "uploading");
    return { ok: true };
  });

export const updateBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    meta
      .omit({ category: true, coverUrl: true })
      .extend({ bookId: z.string().uuid(), archived: z.boolean().optional() })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { bookId, archived, ...fields } = data;
    const patch: { status?: string; updated_at: string } & typeof fields = {
      ...fields,
      updated_at: new Date().toISOString(),
    };
    if (archived !== undefined) patch["status"] = archived ? "archived" : "ready";
    let q = supabaseAdmin.from("books").update(patch).eq("id", bookId);
    if (archived !== undefined) q = q.in("status", ["ready", "archived"]);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const storageStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const totals = new Map<string, { bytes: number; count: number }>();
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabaseAdmin
        .from("books")
        .select("status, file_size")
        .range(from, from + pageSize - 1);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) {
        const t = totals.get(row.status) ?? { bytes: 0, count: 0 };
        t.bytes += row.file_size ?? 0;
        t.count += 1;
        totals.set(row.status, t);
      }
      if (!data || data.length < pageSize) break;
    }
    const byStatus = Object.fromEntries(totals);
    const storedBytes = (byStatus["ready"]?.bytes ?? 0) + (byStatus["archived"]?.bytes ?? 0);
    const storedCount = (byStatus["ready"]?.count ?? 0) + (byStatus["archived"]?.count ?? 0);
    return { byStatus, storedBytes, storedCount };
  });

export const getBookLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z.object({ bookId: z.string().uuid(), download: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    // Row-level rules decide visibility: members see approved ready books, uploaders their own, admins all.
    const { data: book } = await context.supabase
      .from("books")
      .select("id, title, format, kind, storage_path, status")
      .eq("id", data.bookId)
      .maybeSingle();
    if (!book || book.status !== "ready")
      throw new Error("You need an active membership to open this book.");
    if (book.kind === "audiobook") throw new Error("Open this audiobook in the player.");
    const { baseUrl, secret } = storageConfig();
    const name = `${book.title.replace(/[^\w\- ]+/g, "").slice(0, 80) || "book"}.${book.format}`;
    const token = await signToken(
      {
        v: 1,
        act: "read",
        path: book.storage_path,
        name,
        fmt: book.format,
        dl: data.download,
        exp: Math.floor(Date.now() / 1000) + 600,
      },
      secret,
    );
    return {
      url: `${baseUrl}/download.php?t=${encodeURIComponent(token)}`,
      filename: name,
    };
  });
