import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const SITE = "https://narrivaread.com"; // ← update this to your live domain

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const getSitemapXml = createServerFn({ method: "GET" }).handler(
  async (): Promise<string> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !key) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    }

    const db = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [{ data: books }, { data: lists }] = await Promise.all([
      db
        .from("books")
        .select("id, updated_at")
        .eq("status", "ready")
        .eq("review_status", "approved")
        .order("updated_at", { ascending: false })
        .limit(5000),
      db
        .from("reading_lists")
        .select("id, created_at")
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);

    const staticUrls = [
      { loc: "/", priority: "1.0", changefreq: "daily" },
      { loc: "/explore", priority: "0.9", changefreq: "daily" },
      { loc: "/authors", priority: "0.7", changefreq: "weekly" },
      { loc: "/pricing", priority: "0.6", changefreq: "monthly" },
      { loc: "/how-it-works", priority: "0.7", changefreq: "monthly" },
      { loc: "/help", priority: "0.6", changefreq: "monthly" },
      { loc: "/contact", priority: "0.5", changefreq: "yearly" },
      { loc: "/terms", priority: "0.3", changefreq: "yearly" },
      { loc: "/privacy", priority: "0.3", changefreq: "yearly" },
    ];

    const urls: string[] = [];

    for (const s of staticUrls) {
      urls.push(
        `<url><loc>${SITE}${s.loc}</loc><changefreq>${s.changefreq}</changefreq><priority>${s.priority}</priority></url>`,
      );
    }

    for (const b of books ?? []) {
      const lastmod = b.updated_at ? `<lastmod>${b.updated_at}</lastmod>` : "";
      urls.push(
        `<url><loc>${SITE}/book/${b.id}</loc>${lastmod}<changefreq>weekly</changefreq><priority>0.8</priority></url>`,
      );
    }

    for (const l of lists ?? []) {
      const lastmod = l.created_at ? `<lastmod>${l.created_at}</lastmod>` : "";
      urls.push(
        `<url><loc>${SITE}/lists/${l.id}</loc>${lastmod}<changefreq>weekly</changefreq><priority>0.5</priority></url>`,
      );
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;
  },
);
