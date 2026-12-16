import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import {
  BookOpen,
  LogIn,
  LogOut,
  Headphones,
  Heart,
  Play,
  Star,
  X,
  CheckCircle,
  Menu,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/components/account-provider";
import { HeaderSearch } from "@/routes/__root";
import { NotificationBell } from "@/components/notification-bell";
import { catalog, plans, type CatalogBook } from "@/lib/catalog";
import { createCheckout } from "@/lib/marketplace.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function Marketplace({ children }: { children: ReactNode }) {
  const { user } = useAccount();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [menu, setMenu] = useState(false);

  return (
    <div className="market-page">
      <header className="market-header">
        <div className="market-header-inner">
          <Link to="/" className="market-brand">
            <span className="brand-seal">
              <BookOpen />
            </span>
            <span>
              <strong>NARRIVA READ</strong>
              <small>YOUR BOOKS. IN AUDIO.</small>
            </span>
          </Link>
          <Button
            variant="marketGhost"
            size="icon"
            className="mobile-menu"
            aria-label="Toggle navigation"
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </Button>
          <nav className={menu ? "market-nav open" : "market-nav"} aria-label="Main navigation">
            {(
              [
                { to: "/", label: "Home" },
                { to: "/explore", label: "Explore" },
                { to: "/authors", label: "Authors" },
                { to: "/pricing", label: "Pricing" },
                { to: "/contact", label: "Contact" },
              ] as const
            ).map((item) => (
              <Button
                key={item.to}
                variant={path === item.to ? "marketNavy" : "marketGhost"}
                asChild
              >
                <Link to={item.to}>{item.label}</Link>
              </Button>
            ))}
          </nav>
          <HeaderSearch />
          <div className="market-account">
            <NotificationBell />
            <Button variant="marketNavy" asChild>
              <Link to={user ? "/account" : "/auth"}>{user ? "My account" : "Listener"}</Link>
            </Button>
            <Button variant="marketGold" asChild>
              <Link to="/library">Library</Link>
            </Button>
            {user ? (
              <Button
                variant="marketGhost"
                size="icon"
                title="Sign out"
                aria-label="Sign out"
                onClick={async () => {
                  await supabase.auth.signOut();
                  window.location.href = "/";
                }}
              >
                <LogOut />
              </Button>
            ) : (
              <Button variant="marketGhost" size="icon" asChild title="Sign in">
                <Link to="/auth" aria-label="Sign in">
                  <LogIn />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="market-main">{children}</main>
      <footer className="market-footer">
        <Link to="/" className="market-footer-brand">
          <BookOpen size={20} /> Narriva Read
        </Link>
        <span>Your books. In audio.</span>
        <nav>
          <Link to="/explore">Explore</Link>
          <Link to="/authors">Authors</Link>
          <Link to="/pricing">Pricing</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/library">My library</Link>
        </nav>
      </footer>
    </div>
  );
}
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function useCheckout() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (input: { bookId?: string; planId?: string; amount: number; currency?: string }) =>
      createCheckout({ data: input }),
    onSuccess: ({ checkoutUrl }) => {
      toast.success("Purchase created — completing payment");
      const purchaseId = checkoutUrl.split("/").pop();
      if (purchaseId) {
        void navigate({ to: "/checkout/pending/$purchaseId", params: { purchaseId } });
      }
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not start checkout"),
  });
}

export function BookCover({ book, compact = false }: { book: CatalogBook; compact?: boolean }) {
  return (
    <div className={`book-cover cover-${book.cover}${compact ? " compact-cover" : ""}`}>
      {!compact && (
        <div className="cover-tags">
          <span>{book.genre}</span>
          <span>{book.language}</span>
        </div>
      )}
      <strong>{book.title}</strong>
    </div>
  );
}
export function BookCard({
  book,
  onOpen,
}: {
  book: CatalogBook;
  onOpen: (b: CatalogBook) => void;
}) {
  const [favorite, setFavorite] = useState(false);
  const checkout = useCheckout();
  useEffect(() => {
    setFavorite(localStorage.getItem(`favorite-${book.id}`) === "true");
  }, [book.id]);
  return (
    <article className="book-card">
      <div className="book-cover-wrap">
        <BookCover book={book} />
        <Button
          variant="marketOutline"
          size="icon"
          className={`favorite-button${favorite ? " saved" : ""}`}
          aria-label={`${favorite ? "Unsave" : "Save"} ${book.title}`}
          title={favorite ? "Remove from favourites" : "Save to favourites"}
          onClick={() => {
            localStorage.setItem(`favorite-${book.id}`, String(!favorite));
            setFavorite(!favorite);
          }}
        >
          <Heart fill={favorite ? "currentColor" : "none"} />
        </Button>
      </div>
      <div className="book-card-body">
        <div className="book-card-heading">
          <div>
            <h3>{book.title}</h3>
            <p>{book.author}</p>
          </div>
          <Button
            variant="marketNavy"
            size="icon"
            aria-label={`View ${book.title}`}
            title="Book details"
            onClick={() => onOpen(book)}
          >
            <Play />
          </Button>
        </div>
        <div className="book-meta">
          <span className="rating">
            <Star size={12} fill="currentColor" />
            {book.rating}
          </span>
          <span>{book.duration}</span>
          <strong>KSh {book.price}</strong>
        </div>
        <Button
          className="mt-3 w-full"
          onClick={() => {
            if (!UUID_PATTERN.test(book.id)) {
              toast.error("Demo listing — checkout isn't available yet.");
              return;
            }
            checkout.mutate({ bookId: book.id, amount: book.price, currency: "KES" });
          }}
          disabled={checkout.isPending}
        >
          {checkout.isPending ? "Starting…" : `Buy — KSh ${book.price}`}
        </Button>
      </div>
    </article>
  );
}
export function BookDialog({ book, onClose }: { book: CatalogBook | null; onClose: () => void }) {
  const checkout = useCheckout();
  useEffect(() => {
    if (!book) return;
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [book, onClose]);
  if (!book) return null;
  return (
    <div className="market-modal-backdrop" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={book.title}
        className="market-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          autoFocus
          variant="marketGhost"
          size="icon"
          className="modal-close"
          aria-label="Close book details"
          onClick={onClose}
        >
          <X />
        </Button>
        <BookCover book={book} compact />
        <p className="market-kicker">
          DEMO CATALOG · {book.genre} · {book.language}
        </p>
        <h2>{book.title}</h2>
        <p className="market-muted">
          {book.author} · {book.duration}
        </p>
        <p>{book.description}</p>
        <strong>KSh {book.price}</strong>
        <p className="demo-disclaimer">
          This is a sample listing from your reference. Audio previews and purchases are not
          connected yet.
        </p>
        <Button
          className="mt-3 w-full"
          onClick={() => {
            if (!UUID_PATTERN.test(book.id)) {
              toast.error("Demo listing — checkout isn't available yet.");
              return;
            }
            checkout.mutate({ bookId: book.id, amount: book.price, currency: "KES" });
          }}
          disabled={checkout.isPending}
        >
          {checkout.isPending ? "Starting…" : `Buy — KSh ${book.price}`}
        </Button>
        <Button variant="marketNavy" asChild>
          <Link to="/library">
            <Headphones />
            Open my library
            <ArrowRight />
          </Link>
        </Button>
      </section>
    </div>
  );
}
export function PricingCards() {
  const checkout = useCheckout();
  return (
    <div className="pricing-grid">
      {plans.map((plan) => (
        <article className={`price-card${plan.name === "Pro" ? " price-pro" : ""}`} key={plan.name}>
          {plan.name === "Pro" && <span className="gold-label">MOST POPULAR</span>}
          <h3>{plan.name}</h3>
          <p className="plan-audience">{plan.audience}</p>
          <h2>
            {plan.price}
            <small>{plan.name === "Enterprise" ? "" : " / book"}</small>
          </h2>
          <ul>
            {plan.features.map((feature) => (
              <li key={feature}>
                <CheckCircle size={16} />
                {feature}
              </li>
            ))}
          </ul>
          {plan.amount != null ? (
            <Button
              variant={plan.name === "Pro" ? "marketGold" : "marketOutline"}
              className="w-full"
              onClick={() =>
                checkout.mutate({
                  planId: plan.id,
                  amount: plan.amount!,
                  currency: plan.currency,
                })
              }
              disabled={checkout.isPending}
            >
              {checkout.isPending ? "Starting…" : `Buy — ${plan.currency} ${plan.amount}`}
            </Button>
          ) : (
            <Button variant="marketOutline" className="w-full" asChild>
              <Link to="/contact">
                Contact us
                <ArrowRight />
              </Link>
            </Button>
          )}
        </article>
      ))}
    </div>
  );
}
export function DemoLabel() {
  return <span className="demo-label">Reference demo catalog</span>;
}
export { catalog };
