import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useCoverUrls } from "@/lib/covers";
import { CoverImage } from "@/components/cover-image";
import { BookOpen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type ContinueItem = {
  book_id: string;
  title: string;
  author: string;
  cover_url: string;
  page: number;
  total_pages: number;
  percent: number;
  updated_at: string;
  featured_rank: number | null;
  created_at: string;
};

export function ContinueReading() {
  const { data } = useQuery({
    queryKey: ["continue-reading"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("continue_reading", { _limit: 5 });
      if (error) throw error;
      return (data ?? []) as ContinueItem[];
    },
  });

  const coverMap = useCoverUrls(data?.map((item) => item.cover_url) ?? []);

  if (!data || data.length === 0) return null;

  return (
    <section className="my-10">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-[0.18em] text-primary/80">Pick up where you left off</p>
        <h2 className="mt-1 text-xl font-semibold">Continue reading</h2>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {data.map((item) => {
          const src = item.cover_url ? (coverMap.get(item.cover_url) ?? item.cover_url) : null;
          return (
            <Link
              key={item.book_id}
              to="/book/$bookId"
              params={{ bookId: item.book_id }}
              preload="intent"
              className="book-card group block overflow-hidden rounded-lg border bg-card"
            >
              <div className="relative aspect-[2/3] bg-muted">
                <CoverImage src={src} title={item.title} className="h-full w-full" />
                {item.featured_rank != null && (
                  <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
                    Featured
                  </span>
                )}
                {new Date(item.created_at).getTime() > Date.now() - 14 * 86400000 && (
                  <span className="absolute right-2 top-2 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    New
                  </span>
                )}
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/30">
                  <div
                    className="h-full bg-primary"
                    style={{
                      width: `${Math.min(100, Math.max(0, Number(item.percent) || 0))}%`,
                    }}
                  />
                </div>
              </div>
              <div className="p-3">
                <p className="line-clamp-1 text-sm font-medium">{item.title}</p>
                <p className="line-clamp-1 text-xs text-muted-foreground">
                  {item.author || "Unknown"} · {Math.round(Number(item.percent) || 0)}%
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
