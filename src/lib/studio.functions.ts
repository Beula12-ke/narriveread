import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { signToken, storageConfig, verifyToken } from "@/lib/library-signing";
import {
  CHUNK_BYTES,
  MAX_BOOK_BYTES,
  assertUploader,
  getRoles,
  meta,
  metaFields,
  type Ctx,
} from "@/lib/library.functions";
import {
  audiobookStatus,
  canEditSubmission,
  canSubmitForReview,
  initialReviewStatus,
  type ReviewStatus,
} from "@/lib/library-rules";

const uuid = z.string().uuid();

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Loads a book the caller may manage: their own submission, or any book for admins. */
async function managedBook(ctx: Ctx, bookId: string, { edit }: { edit: boolean }) {
  const roles = await assertUploader(ctx);
  const db = await admin();
  const { data: book } = await db.from("books").select("*").eq("id", bookId).maybeSingle();
  if (!book || (!roles.admin && book.uploaded_by !== ctx.userId))
    throw new Error("Book not found.");
  if (edit && !canEditSubmission(book.review_status as ReviewStatus, roles.admin)) {
    throw new Error("This book is in review or already published, so it can no longer be changed.");
  }
  return { book, roles, db };
}

async function refreshAudiobook(db: Awaited<ReturnType<typeof admin>>, bookId: string) {
  const { data: chapters } = await db
    .from("book_chapters")
    .select("status, file_size")
    .eq("book_id", bookId);
  const list = chapters ?? [];
  const size = list
    .filter((c) => c.status === "ready")
    .reduce((n, c) => n + Number(c.file_size), 0);
  await db
    .from("books")
    .update({
      status: audiobookStatus(list),
      file_size: size,
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookId)
    .neq("status", "archived");
}

async function sha256Hex(text: string) {
  const buf = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const createAudiobook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => meta.parse(d))
  .handler(async ({ data, context }) => {
    const roles = await assertUploader(context);
    const db = await admin();
    const id = crypto.randomUUID();
    const { error } = await db.from("books").insert({
      id,
      ...metaFields(data),
      kind: "audiobook",
      format: "audio",
      file_size: 0,
      sha256: await sha256Hex(`audiobook:${id}`),
      storage_path: `audio/${id}`,
      status: "uploading",
      review_status: initialReviewStatus(roles.admin),
      uploaded_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { bookId: id };
  });

export const updateSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => meta.extend({ bookId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { book, db } = await managedBook(context, data.bookId, { edit: true });
    if (
      data.coverUrl &&
      !data.coverUrl.startsWith(`${context.userId}/`) &&
      !data.coverUrl.startsWith(`${book.uploaded_by}/`) &&
      data.coverUrl !== book.cover_url
    ) {
      throw new Error("That cover image does not belong to this book.");
    }
    const { error } = await db
      .from("books")
      .update({ ...metaFields(data), updated_at: new Date().toISOString() })
      .eq("id", data.bookId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const createChapterTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        bookId: uuid,
        title: z.string().trim().min(1).max(300),
        format: z.enum(["mp3", "m4a"]),
        fileSize: z.number().int().positive().max(MAX_BOOK_BYTES),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { book, db } = await managedBook(context, data.bookId, { edit: true });
    if (book.kind !== "audiobook") throw new Error("Chapters can only be added to audiobooks.");
    const { baseUrl, secret } = storageConfig();
    const { data: existing } = await db
      .from("book_chapters")
      .select("*")
      .eq("book_id", data.bookId)
      .eq("sha256", data.sha256)
      .maybeSingle();
    if (existing?.status === "ready") return { duplicate: true as const, title: existing.title };
    let chapter = existing;
    if (existing) {
      if (Number(existing.file_size) !== data.fileSize || existing.format !== data.format)
        throw new Error("This file conflicts with an earlier chapter upload.");
      const { data: upd, error } = await db
        .from("book_chapters")
        .update({ status: "uploading", title: data.title })
        .eq("id", existing.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      chapter = upd;
    } else {
      const { count } = await db
        .from("book_chapters")
        .select("id", { count: "exact", head: true })
        .eq("book_id", data.bookId);
      const id = crypto.randomUUID();
      const { data: ins, error } = await db
        .from("book_chapters")
        .insert({
          id,
          book_id: data.bookId,
          position: count ?? 0,
          title: data.title,
          format: data.format,
          file_size: data.fileSize,
          sha256: data.sha256,
          storage_path: `audio/${data.bookId.slice(0, 2)}/${data.bookId}/${id}.${data.format}`,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      chapter = ins;
    }
    await refreshAudiobook(db, data.bookId);
    const chunks = Math.ceil(data.fileSize / CHUNK_BYTES);
    const token = await signToken(
      {
        v: 1,
        act: "upload",
        bid: chapter!.id,
        path: chapter!.storage_path,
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
      chapterId: chapter!.id as string,
      uploadUrl: `${baseUrl}/upload.php`,
      token,
      chunkSize: CHUNK_BYTES,
      chunks,
    };
  });

async function managedChapter(ctx: Ctx, chapterId: string) {
  const db = await admin();
  const { data: ch } = await db.from("book_chapters").select("*").eq("id", chapterId).maybeSingle();
  if (!ch) throw new Error("Chapter not found.");
  const { book } = await managedBook(ctx, ch.book_id, { edit: true });
  return { ch, book, db };
}

export const completeChapter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        chapterId: uuid,
        receipt: z.string().max(2000),
        duration: z.number().min(0).max(1e6),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { ch, db } = await managedChapter(context, data.chapterId);
    const r = await verifyToken(data.receipt, storageConfig().secret);
    if (
      !r ||
      r["act"] !== "receipt" ||
      r["bid"] !== ch.id ||
      r["sha"] !== ch.sha256 ||
      r["size"] !== Number(ch.file_size) ||
      r["path"] !== ch.storage_path
    ) {
      throw new Error("The storage server receipt could not be verified.");
    }
    const { error } = await db
      .from("book_chapters")
      .update({ status: "ready", duration_seconds: Math.round(data.duration) })
      .eq("id", ch.id);
    if (error) throw new Error(error.message);
    await refreshAudiobook(db, ch.book_id);
    return { ok: true };
  });

export const markChapterFailed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ chapterId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { ch, db } = await managedChapter(context, data.chapterId);
    await db
      .from("book_chapters")
      .update({ status: "failed" })
      .eq("id", ch.id)
      .eq("status", "uploading");
    await refreshAudiobook(db, ch.book_id);
    return { ok: true };
  });

export const updateChapter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        chapterId: uuid,
        title: z.string().trim().min(1).max(300).optional(),
        move: z.enum(["up", "down"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { ch, db } = await managedChapter(context, data.chapterId);
    if (data.title) await db.from("book_chapters").update({ title: data.title }).eq("id", ch.id);
    if (data.move) {
      const { data: all } = await db
        .from("book_chapters")
        .select("id, position")
        .eq("book_id", ch.book_id)
        .order("position")
        .order("created_at");
      const list = all ?? [];
      const i = list.findIndex((c) => c.id === ch.id);
      const j = data.move === "up" ? i - 1 : i + 1;
      if (i >= 0 && j >= 0 && j < list.length) {
        [list[i], list[j]] = [list[j]!, list[i]!];
        await Promise.all(
          list.map((c, pos) => db.from("book_chapters").update({ position: pos }).eq("id", c.id)),
        );
      }
    }
    return { ok: true };
  });

export const submitForReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ bookId: uuid, rightsConfirmed: z.literal(true) }).parse(d))
  .handler(async ({ data, context }) => {
    const { book, db } = await managedBook(context, data.bookId, { edit: true });
    if (
      !canSubmitForReview(
        { review_status: book.review_status as ReviewStatus, status: book.status },
        data.rightsConfirmed,
      )
    ) {
      throw new Error(
        book.status !== "ready"
          ? "Finish uploading every file before submitting."
          : "This book cannot be submitted right now.",
      );
    }
    const now = new Date().toISOString();
    const { error } = await db
      .from("books")
      .update({
        review_status: "pending",
        rights_confirmed_at: now,
        submitted_at: now,
        review_note: "",
        updated_at: now,
      })
      .eq("id", book.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reviewSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({ bookId: uuid, approve: z.boolean(), note: z.string().trim().max(2000).default("") })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!(await getRoles(context)).admin)
      throw new Error("Only library admins can review submissions.");
    if (!data.approve && !data.note)
      throw new Error("Add a note telling the contributor what to change.");
    const db = await admin();
    const { data: rows, error } = await db
      .from("books")
      .update({
        review_status: data.approve ? "approved" : "rejected",
        review_note: data.note,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.bookId)
      .eq("review_status", "pending")
      .select("id");
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("This submission is no longer waiting for review.");
    return { ok: true };
  });

export const listReviewQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await getRoles(context)).admin)
      throw new Error("Only library admins can review submissions.");
    const db = await admin();
    const { data: books, error } = await db
      .from("books")
      .select(
        "id, title, author, kind, format, category, description, file_size, submitted_at, uploaded_by, rights_confirmed_at",
      )
      .eq("review_status", "pending")
      .order("submitted_at")
      .limit(100);
    if (error) throw new Error(error.message);
    const ids = [...new Set((books ?? []).map((b) => b.uploaded_by))];
    const { data: profiles } = ids.length
      ? await db.from("profiles").select("id, display_name").in("id", ids)
      : { data: [] };
    const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
    return (books ?? []).map((b) => ({
      ...b,
      file_size: Number(b.file_size),
      uploader: names.get(b.uploaded_by) || "Contributor",
    }));
  });

export const listContributorApplications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await getRoles(context)).admin)
      throw new Error("Only library admins can see applications.");
    const db = await admin();
    const { data: apps, error } = await db
      .from("contributor_applications")
      .select("*")
      .eq("status", "pending")
      .order("created_at")
      .limit(100);
    if (error) throw new Error(error.message);
    return Promise.all(
      (apps ?? []).map(async (a) => {
        const [{ data: u }, { data: p }] = await Promise.all([
          db.auth.admin.getUserById(a.user_id),
          db.from("profiles").select("display_name").eq("id", a.user_id).maybeSingle(),
        ]);
        return {
          userId: a.user_id,
          message: a.message,
          createdAt: a.created_at,
          email: u?.user?.email ?? "",
          name: p?.display_name ?? "",
        };
      }),
    );
  });

export const decideContributor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ userId: uuid, approve: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await getRoles(context)).admin)
      throw new Error("Only library admins can approve contributors.");
    const db = await admin();
    if (data.approve) {
      const { error } = await db
        .from("user_roles")
        .upsert(
          { user_id: data.userId, role: "contributor" },
          { onConflict: "user_id,role", ignoreDuplicates: true },
        );
      if (error) throw new Error(error.message);
    }
    const { error } = await db
      .from("contributor_applications")
      .update({
        status: data.approve ? "approved" : "rejected",
        reviewed_at: new Date().toISOString(),
      })
      .eq("user_id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getChapterLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ chapterId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    // Row-level rules: chapters are visible only when the caller can see the parent audiobook.
    const { data: ch } = await context.supabase
      .from("book_chapters")
      .select("id, title, format, storage_path, status")
      .eq("id", data.chapterId)
      .maybeSingle();
    if (!ch || ch.status !== "ready")
      throw new Error("You need an active membership to listen to this audiobook.");
    const { baseUrl, secret } = storageConfig();
    const name = `${ch.title.replace(/[^\w\- ]+/g, "").slice(0, 80) || "chapter"}.${ch.format}`;
    // Long-lived enough for seeking through a long chapter in one sitting.
    const token = await signToken(
      {
        v: 1,
        act: "read",
        path: ch.storage_path,
        name,
        fmt: ch.format,
        dl: false,
        exp: Math.floor(Date.now() / 1000) + 8 * 3600,
      },
      secret,
    );
    return { url: `${baseUrl}/download.php?t=${encodeURIComponent(token)}` };
  });
