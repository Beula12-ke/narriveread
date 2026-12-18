import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/account-provider";
import { CoverImage } from "@/components/cover-image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCoverUrls } from "@/lib/covers";

type RecommendedBook = {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
  kind: string | null;
};

export function RecommendedCarousel() {
  const { user } = useAccount();
  const scrollRef = useRef<HTMLDivElement>(null);
  const {
    data: recs,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["recommended"],
    staleTime: 60_000,
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("recommended_books", { _limit: 12 });
      if (error) throw error;
      return (data ?? []) as RecommendedBook[];
    },
  });
  const covers = useCoverUrls(recs?.map((book) => book.cover_url) ?? []);

  if (!user || isError) return null;
  if (isLoading) {
    return (
      <section className="mt-6 space-y-3">
        <Skeleton className="h-7 w-56" />
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-[72%] shrink-0 rounded-xl sm:w-[45%] md:w-[30%]" />
          ))}
        </div>
      </section>
    );
  }
  if (!recs?.length) return null;

  const scroll = (direction: number) =>
    scrollRef.current?.scrollBy({ left: direction * 320, behavior: "smooth" });

  return (
    <section className="mt-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Recommended for you</h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Less recommendations"
            onClick={() => scroll(-1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="More recommendations"
            onClick={() => scroll(1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div
        ref={scrollRef}
        className="carousel-mask flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide pb-2"
      >
        {recs.map((book) => {
          const src = book.cover_url ? (covers.get(book.cover_url) ?? book.cover_url) : null;
          const audiobook = book.kind === "audiobook";
          const content = (
            <>
              <div className="aspect-[2/3] overflow-hidden bg-muted">
                <CoverImage src={src} title={book.title} className="h-full w-full" />
              </div>
              <div className="space-y-1 p-3">
                <p className="line-clamp-1 font-medium">{book.title}</p>
                <p className="line-clamp-1 text-xs text-muted-foreground">
                  {book.author || "Unknown author"} · {audiobook ? "Audiobook" : "Ebook"}
                </p>
              </div>
            </>
          );
          return audiobook ? (
            <Link
              key={book.id}
              to="/listen/$bookId"
              params={{ bookId: book.id }}
              preload="intent"
              className="group w-[72%] shrink-0 snap-start overflow-hidden rounded-xl border bg-card transition hover:shadow-md sm:w-[45%] md:w-[30%]"
            >
              {content}
            </Link>
          ) : (
            <Link
              key={book.id}
              to="/library"
              preload="intent"
              className="group w-[72%] shrink-0 snap-start overflow-hidden rounded-xl border bg-card transition hover:shadow-md sm:w-[45%] md:w-[30%]"
            >
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
