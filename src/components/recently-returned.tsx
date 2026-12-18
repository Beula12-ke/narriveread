import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { History } from "lucide-react";

type Item = {
  book_id: string;
  title: string;
  author: string;
  cover_url: string;
  percent: number;
};

export function RecentlyReturned() {
  const { data } = useQuery({
    queryKey: ["recently-returned"],
    staleTime: 60_000,
    queryFn: async () => {
      const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
      const { data: rows, error } = await supabase
        .from("reading_progress")
        .select("book_id, percent, updated_at, books(id,title,author,cover_url,status,review_status)")
        .lt("updated_at", cutoff)
        .lt("percent", 50)
        .order("updated_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      const items: Item[] = [];
      for (const r of rows ?? []) {
        const b = (r as any).books;
        if (b && b.status === "ready" && b.review_status === "approved") {
          items.push({
            book_id: r.book_id,
            title: b.title,
            author: b.author ?? "",
            cover_url: b.cover_url ?? "",
            percent: Number(r.percent),
          });
        }
      }
      return items;
    },
  });

  if (!data || data.length === 0) return null;

  return (
    <section className="my-10">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-[0.18em] text-primary/80">Paused</p>
        <h2 className="mt-1 flex items-center gap-2 text-xl font-semibold">
          <History className="h-5 w-5 text-primary" /> Recently returned
        </h2>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {data.map((item) => (
          <Link
            key={item.book_id}
            to="/book/$bookId"
            params={{ bookId: item.book_id }}
            preload="intent"
            className="book-card flex gap-3 rounded-lg border bg-card p-3"
          >
            <div className="aspect-[2/3] w-16 shrink-0 overflow-hidden rounded bg-muted">
              {item.cover_url ? (
                <img src={item.cover_url} alt={item.title} loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  {item.title.charAt(0)}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="line-clamp-1 text-sm font-medium">{item.title}</p>
              <p className="line-clamp-1 text-xs text-muted-foreground">{item.author}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                You paused at {Math.round(item.percent)}%
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
