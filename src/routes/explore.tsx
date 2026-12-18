import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Search, SlidersHorizontal, X, BookOpen } from "lucide-react";
import { Marketplace } from "@/components/marketplace";
import { RecommendedCarousel } from "@/components/recommended-carousel";
import { RouteError } from "@/components/route-error";
import { CoverImage } from "@/components/cover-image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/account-provider";
import { useCoverUrls } from "@/lib/covers";
import { getFeaturedBooks } from "@/lib/featured.functions";
import { genres } from "@/lib/catalog";
import { pageHead } from "@/lib/page-head";

type ExploreBook = {
  id: string;
  title: string;
  author: string;
  kind: string;
  category: string;
  language: string;
  coverPath: string | null;
  coverUrl: string | null;
  featured_rank: number | null;
  created_at: string;
};

export const Route = createFileRoute("/explore")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    q?: string;
    genre?: string;
    author?: string;
  } => ({
    q: typeof search["q"] === "string" ? search["q"] : "",
    genre: typeof search["genre"] === "string" ? search["genre"] : "",
    author: typeof search["author"] === "string" ? search["author"] : "",
  }),
  head: () =>
    pageHead(
      "Explore Audiobooks — Narriva Read",
      "Discover fiction, business, faith and learning in the Narriva Read audiobook catalog.",
    ),
  component: Explore,
  errorComponent: RouteError,
});

function BookCard({ book }: { book: ExploreBook }) {
  const target = { to: "/book/$bookId" as const, params: { bookId: book.id } };
  return (
    <article className="book-card group overflow-hidden rounded-xl border border-border bg-card">
      <Link to={target.to} params={target.params} preload="intent" className="block">
        <div className="relative aspect-[2/3] bg-muted">
          <CoverImage src={book.coverUrl} title={book.title} className="h-full w-full" />
          {book.featured_rank != null && (
            <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
              Featured
            </span>
          )}
          {new Date(book.created_at).getTime() > Date.now() - 14 * 86400000 && (
            <span className="absolute right-2 top-2 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              New
            </span>
          )}
        </div>
      </Link>
      <div className="space-y-1 p-3">
        <Link
          to={target.to}
          params={target.params}
          preload="intent"
          className="line-clamp-1 font-medium hover:underline"
        >
          {book.title}
        </Link>
        <p className="line-clamp-1 text-xs text-muted-foreground">
          {book.author || "Unknown author"} · {book.category || "Uncategorized"}
        </p>
      </div>
    </article>
  );
}

function Explore() {
  const { user } = useAccount();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [query, setQuery] = useState(search.q ?? "");
  const [genre, setGenre] = useState(search.genre ?? "");
  const [language, setLanguage] = useState("");

  useEffect(() => {
    setQuery(search.q ?? "");
  }, [search.q]);

  const author = search.author ?? "";
  const term = query.trim() || author.trim();

  type ExploreRow = {
    id: string;
    title: string;
    author: string;
    kind: string;
    category: string;
    language: string;
    cover_url: string | null;
    featured_rank: number | null;
    created_at: string;
  };

  const toExploreBook = (book: ExploreRow): ExploreBook => ({
    id: book.id,
    title: book.title,
    author: book.author,
    kind: book.kind,
    category: book.category,
    language: book.language,
    coverPath: book.cover_url,
    coverUrl: null,
    featured_rank: book.featured_rank,
    created_at: book.created_at,
  });

  const booksQuery = useQuery({
    queryKey: ["explore-books", query, author, genre, language],
    enabled: Boolean(user),
    staleTime: 30_000,
    queryFn: async () => {
      const base = () => {
        let request = supabase
          .from("books")
          .select("id,title,author,cover_url,kind,category,language,featured_rank,created_at")
          .eq("status", "ready")
          .eq("review_status", "approved");
        if (author.trim()) request = request.ilike("author", `%${author.trim()}%`);
        if (genre) request = request.eq("category", genre);
        if (language) request = request.eq("language", language);
        return request;
      };

      if (!term) {
        const { data, error } = await base();
        if (error) throw error;
        return (data ?? []).map(toExploreBook);
      }

      // PostgREST treats commas as OR separators, so split the search when the
      // query contains them instead of letting it break the .or() filter.
      if (/[,(]/.test(term)) {
        const [byTitle, byAuthor] = await Promise.all([
          base().ilike("title", `%${term}%`),
          base().ilike("author", `%${term}%`),
        ]);
        if (byTitle.error || byAuthor.error) throw byTitle.error ?? byAuthor.error;
        const byId = new Map<string, ExploreRow>();
        for (const book of [...(byTitle.data ?? []), ...(byAuthor.data ?? [])]) {
          byId.set(book.id, book);
        }
        return [...byId.values()].map(toExploreBook);
      }

      const { data, error } = await base().or(`title.ilike.%${term}%,author.ilike.%${term}%`);
      if (error) throw error;
      return (data ?? []).map(toExploreBook);
    },
  });

  const featuredQuery = useQuery({
    queryKey: ["explore-featured"],
    enabled: !user,
    staleTime: 30_000,
    queryFn: async () => {
      const data = await getFeaturedBooks();
      return data.map((book) => ({
        id: book.id,
        title: book.title,
        author: book.author,
        kind: book.kind,
        category: book.category,
        language: book.language,
        coverPath: null,
        coverUrl: book.coverUrl,
        featured_rank: null,
        created_at: "",
      }));
    },
  });

  const sourceBooks = user ? (booksQuery.data ?? []) : (featuredQuery.data ?? []);
  const coverPaths = sourceBooks.map((book) => book.coverPath).filter(Boolean);
  const covers = useCoverUrls(coverPaths);
  const books = sourceBooks.map((book) => ({
    ...book,
    coverUrl:
      book.coverUrl ?? (book.coverPath ? (covers.get(book.coverPath) ?? book.coverPath) : null),
  }));

  const isLoading = user ? booksQuery.isLoading : featuredQuery.isLoading;
  const isError = user ? booksQuery.isError : featuredQuery.isError;
  const showRecommended = Boolean(user) && !term && !genre && !language;

  function clearFilters() {
    setQuery("");
    setGenre("");
    setLanguage("");
    void navigate({
      to: "/explore",
      search: { q: "", genre: "", author: "" },
    });
  }

  function clearAuthor() {
    void navigate({
      to: "/explore",
      search: { q: search.q ?? "", genre: search.genre ?? "", author: "" },
    });
  }

  return (
    <Marketplace>
      <div className="market-page-heading">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-primary/80">The catalogue</p>
          <h1 className="mt-1 text-xl font-semibold">
            {query ? `Results for "${query}"` : author ? `Books by ${author}` : "Explore Audiobooks"}
          </h1>
        </div>
        <div className="catalog-filters">
          <SlidersHorizontal size={17} />
          <select
            aria-label="Category"
            value={genre}
            onChange={(event) => setGenre(event.target.value)}
          >
            <option value="">All Categories</option>
            {genres.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
          <select
            aria-label="Language"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
          >
            <option value="">All Languages</option>
            <option value="EN">English</option>
            <option value="SW">Swahili</option>
            <option value="FR">French</option>
          </select>
        </div>
      </div>

      {author && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Showing books by {author}</span>
          <Button variant="link" size="sm" onClick={clearAuthor}>
            Clear author
          </Button>
        </div>
      )}

      <label className="catalog-query">
        <Search size={16} />
        <input
          aria-label="Filter books"
          placeholder="Search title or author"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>
            <X size={14} />
          </button>
        )}
      </label>

      {showRecommended && <RecommendedCarousel />}

      {isLoading ? (
        <div className="catalog-grid">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-xl border border-border bg-card">
              <Skeleton className="aspect-[2/3] w-full rounded-none skeleton-shimmer" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="catalog-empty">
          <h2>Couldn't load the catalogue</h2>
          <p>Check your connection and try again.</p>
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => void (user ? booksQuery.refetch() : featuredQuery.refetch())}
          >
            Try again
          </Button>
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <BookOpen className="h-8 w-8 text-primary" />
          </div>
          <h3 className="mt-4 text-lg font-semibold">No books match</h3>
            <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">
              {query ? "Try a different search." : "Check back soon — new titles are added regularly."}
            </p>
        </div>
      ) : (
        <div className="catalog-grid">
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      )}
    </Marketplace>
  );
}
