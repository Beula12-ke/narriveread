import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const bookIdSchema = z.string().uuid();

/**
 * Public book metadata for the shareable /book/$bookId page.
 *
 * Uses the service role server-side so the page works without an authenticated
 * session, but returns only published/approved metadata plus a short-lived cover
 * URL. Storage paths, file contents and private fields are never returned.
 */
export const getPublicBook = createServerFn({ method: "GET" })
  .validator(bookIdSchema)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: book, error } = await supabaseAdmin
      .from("books")
      .select(
        "id,title,author,cover_url,kind,format,category,language,description,file_size,rating_sum,rating_count,read_count",
      )
      .eq("id", data)
      .eq("status", "ready")
      .eq("review_status", "approved")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!book) return null;

    const { data: signed } = await supabaseAdmin.storage
      .from("book-covers")
      .createSignedUrls(book.cover_url ? [book.cover_url] : [], 3600);
    const coverUrl = signed?.find((entry) => entry.path === book.cover_url)?.signedUrl ?? null;

    return { ...book, coverUrl };
  });
