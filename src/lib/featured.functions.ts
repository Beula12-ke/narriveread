import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type FeaturedBook = {
  id: string;
  title: string;
  author: string;
  kind: string;
  category: string;
  language: string;
  coverUrl: string;
};

/** Public: books admins chose for the homepage. Uses the publishable key; the database function only returns published books. */
export const getFeaturedBooks = createServerFn({ method: "GET" }).handler(
  async (): Promise<FeaturedBook[]> => {
    try {
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
      const url = process.env["SUPABASE_URL"];
      if (!key || !url) return [];
      const db = createClient<Database>(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (input, init) => {
            const h = new Headers(init?.headers);
            if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
              h.delete("Authorization");
            h.set("apikey", key);
            return fetch(input, { ...init, headers: h });
          },
        },
      });
      const { data, error } = await db.rpc("featured_books");
      if (error || !data) return [];
      const paths = data.map((b) => b.cover_url).filter(Boolean);
      const signed = paths.length
        ? ((await db.storage.from("book-covers").createSignedUrls(paths, 6 * 3600)).data ?? [])
        : [];
      const urls = new Map(
        signed.filter((s) => s.signedUrl).map((s) => [s.path ?? "", s.signedUrl as string]),
      );
      return data.map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        kind: b.kind,
        category: b.category,
        language: b.language,
        coverUrl: urls.get(b.cover_url) ?? "",
      }));
    } catch {
      return [];
    }
  },
);

export const featuredQuery = queryOptions({
  queryKey: ["featured-books"],
  queryFn: () => getFeaturedBooks(),
  staleTime: 5 * 60 * 1000,
});
