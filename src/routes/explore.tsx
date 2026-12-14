import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Marketplace, BookCard, BookDialog, DemoLabel } from "@/components/marketplace";
import { catalog, genres, type CatalogBook } from "@/lib/catalog";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/explore")({
  validateSearch: (search: Record<string, unknown>): { q?: string; genre?: string } => ({
    q: typeof search["q"] === "string" ? search["q"] : "",
    genre: typeof search["genre"] === "string" ? search["genre"] : "",
  }),
  head: () =>
    pageHead(
      "Explore Audiobooks — Narriva Read",
      "Discover fiction, business, faith and learning in the Narriva Read audiobook catalog.",
    ),
  component: Explore,
});
function Explore() {
  const search = Route.useSearch();
  const [query, setQuery] = useState(search.q ?? "");
  const [genre, setGenre] = useState(search.genre ?? "");
  const [language, setLanguage] = useState("");
  const [sort, setSort] = useState("popular");
  const [book, setBook] = useState<CatalogBook | null>(null);
  const books = catalog
    .filter(
      (b) =>
        (!genre || genre === b.genre) &&
        (!language || language === b.language) &&
        `${b.title} ${b.author}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "price"
        ? a.price - b.price
        : sort === "title"
          ? a.title.localeCompare(b.title)
          : b.rating - a.rating,
    );
  return (
    <Marketplace>
      <div className="market-page-heading">
        <div>
          <h1>Explore Audiobooks</h1>
          <DemoLabel />
        </div>
        <div className="catalog-filters">
          <SlidersHorizontal size={17} />
          <select aria-label="Genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="">All Genres</option>
            {genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select
            aria-label="Language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="">All Languages</option>
            <option value="EN">English</option>
            <option value="SW">Swahili</option>
            <option value="FR">French</option>
          </select>
          <select aria-label="Sort books" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="popular">Popular</option>
            <option value="price">Price: low to high</option>
            <option value="title">Title: A–Z</option>
          </select>
        </div>
      </div>
      <label className="catalog-query">
        <Search size={16} />
        <input
          aria-label="Filter books"
          placeholder="Search title or author"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="catalog-grid">
        {books.map((b) => (
          <BookCard key={b.id} book={b} onOpen={setBook} />
        ))}
      </div>
      {!books.length && (
        <div className="catalog-empty">
          <h2>No books found</h2>
          <p>Try another title, author or genre.</p>
        </div>
      )}
      <BookDialog book={book} onClose={() => setBook(null)} />
    </Marketplace>
  );
}
