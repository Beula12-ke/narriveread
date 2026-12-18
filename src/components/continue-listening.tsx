import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useCoverUrls } from "@/lib/covers";
import { CoverImage } from "@/components/cover-image";
import { Headphones } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type ContinueItem = {
  book_id: string;
  title: string;
  author: string;
  cover_url: string;
  chapter_id: string | null;
  position_seconds: number;
  duration_seconds: number | null;
  progress_pct: number;
  updated_at: string;
  featured_rank: number | null;
  created_at: string;
};

export function ContinueListening() {
  const { data, isLoading } = useQuery({
    queryKey: ["continue-listening"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("continue_listening", { _limit: 5 });
      if (error) throw error;
      return (data ?? []) as ContinueItem[];
    },
  });

  // The RPC returns storage paths; covers live in a private bucket, so sign them.
  const coverMap = useCoverUrls(data?.map((item) => item.cover_url) ?? []);

  if (isLoading) {
    return (
      <section className="my-10">
        <div className="mb-4">
          <p className="text-xs uppercase tracking-[0.18em] text-primary/80">Your last audiobook</p>
          <h2 className="mt-1 text-xl font-semibold">Continue listening</h2>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-lg border bg-card">
              <Skeleton className="aspect-[2/3] w-full skeleton-shimmer" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }
  if (!data || data.length === 0) return null;

  return (
    <section className="my-10">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-[0.18em] text-primary/80">Your last audiobook</p>
        <h2 className="mt-1 text-xl font-semibold">Continue listening</h2>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {data.map((item) => {
          const src = item.cover_url ? (coverMap.get(item.cover_url) ?? item.cover_url) : null;
          return (
            <Link
              key={item.book_id}
              to="/listen/$bookId"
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
                  <div className="h-full bg-primary" style={{ width: `${item.progress_pct}%` }} />
                </div>
              </div>
              <div className="p-3">
                <p className="line-clamp-1 text-sm font-medium">{item.title}</p>
                <p className="line-clamp-1 text-xs text-muted-foreground">
                  {item.author || "Unknown"} · {Math.round(item.progress_pct)}%
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
