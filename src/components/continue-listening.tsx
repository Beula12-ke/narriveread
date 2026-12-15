import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useCoverUrls } from "@/lib/covers";
import { Headphones } from "lucide-react";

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

  if (isLoading) return null;
  if (!data || data.length === 0) return null;

  return (
    <section className="my-10">
      <div className="mb-4 flex items-center gap-2">
        <Headphones className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-semibold">Continue listening</h2>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {data.map((item) => {
          const src = item.cover_url ? (coverMap.get(item.cover_url) ?? item.cover_url) : null;
          return (
            <Link
              key={item.book_id}
              to="/listen/$bookId"
              params={{ bookId: item.book_id }}
              className="group block overflow-hidden rounded-lg border bg-card transition hover:shadow-md"
            >
              <div className="relative aspect-[2/3] bg-muted">
                {src ? (
                  <img src={src} alt={item.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    No cover
                  </div>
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
