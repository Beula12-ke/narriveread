import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Marketplace, DemoLabel } from "@/components/marketplace";
import { catalog, type CatalogBook } from "@/lib/catalog";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/authors")({
  head: () =>
    pageHead(
      "Author Directory — Narriva Read",
      "Meet the voices behind African stories in the Narriva Read reference author directory.",
    ),
  component: Authors,
});
function Authors() {
  const [query, setQuery] = useState("");
  const order = [
    "river",
    "hustle",
    "grace",
    "maths",
    "village",
    "mindset",
    "whispers",
    "startup",
    "purpose",
    "queen",
    "spirit",
    "chemistry",
  ];
  return (
    <Marketplace>
      <div className="market-page-heading">
        <div>
          <h1>Author Directory</h1>
          <p>Discover voices behind Africa’s audiobooks. Follow, explore, support.</p>
          <DemoLabel />
        </div>
        <label className="catalog-query">
          <Search size={16} />
          <input
            aria-label="Search authors"
            placeholder="Search authors..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="author-grid">
        {order
          .map((id) => catalog.find((b) => b.id === id))
          .filter((b): b is CatalogBook => Boolean(b))
          .filter((b) => b.author.toLowerCase().includes(query.toLowerCase()))
          .map((b) => (
            <article key={b.id} className="author-card">
              <div className="author-card-head">
                <span className={`author-avatar cover-${b.cover}`}>{b.initials}</span>
                <div>
                  <h2>
                    <Link to="/explore" search={{ author: b.author }} className="hover:underline">
                      {b.author}
                    </Link>
                  </h2>
                  <p>1 book · {b.genre}</p>
                </div>
              </div>
              <p className="author-description">{b.description}</p>
              <span className={`author-mini-cover cover-${b.cover}`} />
              <Button variant="marketOutline" className="w-full" asChild>
                <Link to="/explore" search={{ author: b.author }}>
                  View books by {b.author}
                </Link>
              </Button>
            </article>
          ))}
      </div>
    </Marketplace>
  );
}
