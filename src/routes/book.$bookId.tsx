import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Headphones, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CoverImage } from "@/components/cover-image";
import { Marketplace } from "@/components/marketplace";
import { pageHead } from "@/lib/page-head";
import { getPublicBook } from "@/lib/public-books.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/book/$bookId")({
  head: () =>
    pageHead(
      "Book details — Narriva Read",
      "View book details and start reading or listening on Narriva Read.",
    ),
  errorComponent: ({ error }: { error: unknown }) => (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <p className="font-semibold">Couldn't load this book</p>
      <p className="text-sm text-muted-foreground">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <Button onClick={() => window.location.reload()} className="mt-4">
        Try again
      </Button>
    </div>
  ),
  component: PublicBookDetail,
});

type PublicBook = Awaited<ReturnType<typeof getPublicBook>>;

function PublicBookDetail() {
  const { bookId } = useParams({ from: "/book/$bookId" });
  const fetchBook = useServerFn(getPublicBook);
  const {
    data: book,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["public-book", bookId],
    queryFn: () => fetchBook({ data: bookId }),
    staleTime: 60_000,
  });

  const { data: related = [] } = useQuery({
    queryKey: ["related-author", book?.author, book?.id],
    enabled: Boolean(book?.author),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id,title,author,cover_url")
        .eq("status", "ready")
        .eq("review_status", "approved")
        .eq("author", book!.author)
        .neq("id", book!.id)
        .limit(4);
      if (error) throw error;
      return data ?? [];
    },
  });

  if (isLoading) {
    return (
      <Marketplace>
        <div className="mx-auto max-w-4xl px-4 py-10">
          <p className="text-muted-foreground">Loading…</p>
        </div>
      </Marketplace>
    );
  }

  if (isError || !book) {
    return (
      <Marketplace>
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <h1 className="text-2xl font-semibold">Book not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This title may be unavailable or the link may be out of date.
          </p>
          <Button variant="link" className="mt-4" asChild>
            <Link to="/explore">Browse explore</Link>
          </Button>
        </div>
      </Marketplace>
    );
  }

  const audiobook = book.kind === "audiobook";
  const format = book.format.toUpperCase();
  const rating = book.rating_count > 0 ? book.rating_sum / book.rating_count : 0;

  return (
    <Marketplace>
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Button variant="link" size="sm" asChild className="mb-4">
          <Link to="/explore">← Back to explore</Link>
        </Button>

        <div className="grid gap-8 sm:grid-cols-[240px_1fr]">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <CoverImage src={book.coverUrl} title={book.title} className="aspect-[2/3] w-full" />
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {audiobook ? "Audiobook" : `${format} · ${book.kind}`}
              </p>
              <h1 className="mt-1 text-3xl font-semibold">{book.title}</h1>
              <p className="mt-1 text-muted-foreground">{book.author || "Unknown author"}</p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              {book.category ? <span>{book.category}</span> : null}
              <span>{book.language}</span>
              <span>{format}</span>
              {book.file_size ? <span>{(book.file_size / 1048576).toFixed(1)} MB</span> : null}
            </div>

            {book.description ? (
              <p className="text-sm leading-relaxed">{book.description}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No description available.</p>
            )}

            {related.length > 0 && (
              <div className="mt-10">
                <h2 className="text-lg font-semibold">Also by {book.author}</h2>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {related.map((b: any) => (
                    <Link
                      key={b.id}
                      to="/book/$bookId"
                      params={{ bookId: b.id }}
                      preload="intent"
                      className="book-card block overflow-hidden rounded-lg border"
                    >
                      <div className="aspect-[2/3] bg-muted">
                        {b.cover_url ? (
                          <img src={b.cover_url} alt={b.title} loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                            {b.title.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="line-clamp-1 text-sm font-medium">{b.title}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 text-sm">
              {book.rating_count > 0 ? (
                <span className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                  {rating.toFixed(1)} ({book.rating_count}{" "}
                  {book.rating_count === 1 ? "rating" : "ratings"})
                </span>
              ) : (
                <span className="text-muted-foreground">Unrated</span>
              )}
              <span className="text-muted-foreground">
                {book.read_count} {book.read_count === 1 ? "reader" : "readers"}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {audiobook ? (
                <Button variant="studio" asChild>
                  <Link to="/listen/$bookId" params={{ bookId: book.id }} preload="intent">
                    <Headphones className="mr-1 h-4 w-4" />
                    Listen
                  </Link>
                </Button>
              ) : (
                <Button variant="studio" asChild>
                  <Link to="/read/$bookId" params={{ bookId: book.id }} preload="intent">
                    <BookOpen className="mr-1 h-4 w-4" />
                    Read
                  </Link>
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link to="/explore">More books</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Marketplace>
  );
}
