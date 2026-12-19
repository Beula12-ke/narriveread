import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Globe,
  Headphones,
  Mic,
  ShieldCheck,
  Sparkles,
  Upload,
  DollarSign,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Marketplace,
  BookCard,
  BookCover,
  BookDialog,
  PricingCards,
  DemoLabel,
} from "@/components/marketplace";
import { ContinueListening } from "@/components/continue-listening";
import { ContinueReading } from "@/components/continue-reading";
import { RecentlyReturned } from "@/components/recently-returned";
import { useReveal } from "@/hooks/use-reveal";
import { useAccount } from "@/components/account-provider";
import { catalog, genres, type CatalogBook } from "@/lib/catalog";
import { pageHead } from "@/lib/page-head";
import { useSuspenseQuery } from "@tanstack/react-query";
import { featuredQuery, type FeaturedBook } from "@/lib/featured.functions";
import heroImage from "@/assets/market-hero.jpg";
// Video files live in /public/videos (see public/videos/README.txt).
const introVideo = { url: "/videos/narriva-intro.mp4" };
const introWebm = { url: "/videos/narriva-intro.webm" };
const brandLoop = { url: "/videos/narriva-brand-loop.mp4" };
const brandLoopWebm = { url: "/videos/narriva-brand-loop.webm" };
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Narriva Read — Your books. In audio.",
      "Explore African stories, discover authors and compare publishing plans at Narriva Read.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(featuredQuery),
  component: Index,
});
function Index() {
  const [book, setBook] = useState<CatalogBook | null>(null);
  const [featured, setFeatured] = useState(0);
  const pageRef = useRef<HTMLDivElement>(null);
  const continueReadingRef = useReveal<HTMLDivElement>();
  const continueListeningRef = useReveal<HTMLDivElement>();
  const recentlyReturnedRef = useReveal<HTMLDivElement>();
  const featuredRef = useReveal<HTMLDivElement>();
  const { user } = useAccount();
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.08 },
    );
    pageRef.current?.querySelectorAll(".reveal").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
  const trending = ["river", "hustle", "village", "whispers"];
  const newly = ["hustle", "maths", "mindset", "whispers"];
  const demoFeatured = [catalog[4], catalog[2], catalog[0], catalog[5], catalog[9]];
  const { data: realFeatured } = useSuspenseQuery(featuredQuery);
  const featuredBooks: (CatalogBook | FeaturedBook)[] = realFeatured.length
    ? realFeatured
    : demoFeatured.filter((b): b is CatalogBook => Boolean(b));
  const isReal = (b: CatalogBook | FeaturedBook): b is FeaturedBook => "coverUrl" in b;
  return (
    <Marketplace>
      <div ref={pageRef}>
        <section className="market-hero hero-grain">
          {/* Floating theme control */}
          <div className="absolute right-4 top-4 z-10 hidden md:block">
            <div className="rounded-full border border-white/20 bg-black/30 p-1 backdrop-blur-md">
              <ThemeToggle />
            </div>
          </div>
          <video
            className="market-hero-video"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster={heroImage}
            aria-hidden="true"
          >
            <source src={brandLoop.url} type="video/mp4" />
            <source src={brandLoopWebm.url} type="video/webm" />
          </video>
          <img
            src={heroImage}
            alt="An open book and gold headphones"
            width={1536}
            height={1024}
            className="market-hero-image"
            aria-hidden="true"
          />
          <div className="market-hero-content">
            <span className="hero-pill">
              <Sparkles size={15} />
              African stories · New voices · Endless possibilities
            </span>
            <p className="hero-brand-name">NARRIVA READ</p>
            <h1>
              Great <span className="hero-underline">Stories</span>.
              <br />
              Now Speak to You.
            </h1>
            <p className="hero-description">
              Turn written books into immersive audio experiences. Publish your stories, discover
              new worlds, and listen wherever life takes you.
            </p>
            <div className="hero-actions">
              <Button variant="marketGold" size="lg" asChild>
                <Link to="/auth">
                  <Upload />
                  Start Publishing
                </Link>
              </Button>
              <Button variant="marketOutline" size="lg" asChild>
                <Link to="/explore">
                  <Headphones />
                  Explore Audiobooks
                </Link>
              </Button>
            </div>
            <div className="hero-sound" aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <span key={i} className="wave-bar" />
              ))}
            </div>
            <p className="hero-footnote">
              <ShieldCheck size={16} />
              Your stories. Your voice. Your next chapter.
            </p>
          </div>
        </section>
        <div className="divider-flourish" aria-hidden="true">
          <span />
          <span className="flourish-icon">✦</span>
          <span />
        </div>
        <div ref={continueReadingRef} className="reveal-wrapper">
          {user ? <ContinueReading /> : null}
        </div>
        <div ref={continueListeningRef} className="reveal-wrapper">
          {user ? <ContinueListening /> : null}
        </div>
        <div ref={recentlyReturnedRef} className="reveal-wrapper">
          {user ? <RecentlyReturned /> : null}
        </div>
        <div ref={featuredRef} className="reveal-wrapper">
          <section className="featured-band reveal fade-in">
            <div className="section-heading">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-primary/80">
                  Curated for you
                </p>
                <h2 className="mt-1 text-2xl font-semibold">Featured Today</h2>
                {!realFeatured.length && <DemoLabel />}
              </div>
              <div className="carousel-controls">
                <Button
                  variant="marketOutline"
                  size="icon"
                  aria-label="Previous featured books"
                  onClick={() =>
                    setFeatured((featured + featuredBooks.length - 1) % featuredBooks.length)
                  }
                >
                  <ChevronLeft />
                </Button>
                <Button
                  variant="marketNavy"
                  size="icon"
                  aria-label="Next featured books"
                  onClick={() => setFeatured((featured + 1) % featuredBooks.length)}
                >
                  <ChevronRight />
                </Button>
              </div>
            </div>
            <div className="carousel-mask featured-grid">
              {[0, 1, 2].slice(0, Math.min(3, featuredBooks.length)).map((offset) => {
                const b = featuredBooks[(featured + offset) % featuredBooks.length];
                if (!b) return null;
                if (isReal(b))
                  return (
                    <article className="featured-book" key={b.id}>
                      {b.coverUrl ? (
                        <img
                          src={b.coverUrl}
                          alt={`${b.title} cover`}
                          loading="lazy"
                          className="book-cover compact-cover object-cover p-0"
                        />
                      ) : (
                        <div className="book-cover cover-river compact-cover">
                          <strong>{b.title}</strong>
                        </div>
                      )}
                      <div>
                        <h3>{b.title}</h3>
                        <p>
                          {b.author || "Narriva Read"}
                          {b.category ? ` · ${b.category}` : ""}
                        </p>
                        <div className="featured-meta">
                          <span>{b.kind === "audiobook" ? "Audiobook" : "Ebook"}</span>
                          {b.language && <span>{b.language}</span>}
                        </div>
                        <Button variant="marketGhost" className="preview-link" asChild>
                          {b.kind === "audiobook" ? (
                            <Link to="/listen/$bookId" params={{ bookId: b.id }} preload="intent">
                              Listen now
                              <Play size={12} />
                            </Link>
                          ) : (
                            <Link to="/library">
                              Read now
                              <Play size={12} />
                            </Link>
                          )}
                        </Button>
                      </div>
                    </article>
                  );
                return (
                  <article className="featured-book" key={b.id}>
                    <BookCover book={b} compact />
                    <div>
                      <h3>{b.title}</h3>
                      <p>
                        {b.author} · {b.genre}
                      </p>
                      <div className="featured-meta">
                        <span>★ {b.rating}</span>
                        <span>{b.duration}</span>
                        <strong>KSh {b.price}</strong>
                      </div>
                      <Button
                        variant="marketGhost"
                        className="preview-link"
                        onClick={() => setBook(b)}
                      >
                        View book
                        <Play size={12} />
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="featured-bottom">
              <Globe size={17} />
              English · Swahili · French<span>Stories without borders</span>
            </p>
          </section>
        </div>
        <section className="market-section reveal">
          <div className="section-heading">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-primary/80">Browse by genre</p>
              <h2 className="mt-1 text-2xl font-semibold">Popular Categories</h2>
            </div>
            <Button variant="marketGhost" asChild>
              <Link to="/explore">
                View all
                <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="category-grid">
            {genres.map((genre) => (
              <Link className="category-card" to="/explore" search={{ genre, q: "" }} key={genre}>
                <span>
                  <BookOpen />
                </span>
                <strong>{genre}</strong>
                <small>2 audiobooks</small>
              </Link>
            ))}
          </div>
        </section>
        <section className="collections-grid market-section reveal">
          {[
            { title: "Trending Now", badge: "Most listened", ids: trending },
            { title: "Newly Published", badge: "This week", ids: newly },
          ].map((collection) => (
            <div className="collection-column" key={collection.title}>
              <div className="section-heading">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-primary/80">
                    Curated collections
                  </p>
                  <h2 className="mt-1 text-xl font-semibold">{collection.title}</h2>
                </div>
                <span className="collection-badge">{collection.badge}</span>
              </div>
              <div className="collection-books">
                {collection.ids.map((id) => {
                  const b = catalog.find((b) => b.id === id);
                  return b ? <BookCard key={id} book={b} onOpen={setBook} /> : null;
                })}
              </div>
            </div>
          ))}
        </section>
        <section className="intro-section market-section reveal">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-primary/80">Meet Narriva Read</p>
            <h2 className="mt-1 text-3xl font-semibold">
              Your next chapter,
              <br />
              out loud.
            </h2>
            <p>A world of stories, wherever life takes you.</p>
          </div>
          <video className="market-video" controls playsInline preload="metadata">
            <source src={introVideo.url} type="video/mp4" />
            <source src={introWebm.url} type="video/webm" />
          </video>
        </section>
        <section className="how-section market-section reveal">
          <div className="center-heading">
            <span className="section-pill">
              <Sparkles size={14} />
              How Narriva Read Works
            </span>
            <p className="text-xs uppercase tracking-[0.18em] text-primary/80">
              Three simple steps
            </p>
            <h2 className="mt-1 text-3xl font-semibold">
              From Manuscript to Marketplace in 3 Steps
            </h2>
            <p>
              Designed for authors who want to publish without compromising quality. No studio
              needed.
            </p>
          </div>
          <div className="steps-grid">
            {[
              {
                name: "Upload",
                icon: Upload,
                text: "PDF or DOCX up to 50MB. We validate, store securely and ask for copyright declaration.",
              },
              {
                name: "Convert",
                icon: Mic,
                text: "AI extracts text, preserves chapters, lets you fix errors and choose Kenyan voices.",
              },
              {
                name: "Publish & Earn",
                icon: DollarSign,
                text: "Set price, pay a one-time fee, publish. 70% goes to you, paid via M-Pesa.",
              },
            ].map((step, i) => (
              <article className="step-card" key={step.name}>
                <div>
                  <span className="step-number">0{i + 1}</span>
                  <step.icon size={20} />
                </div>
                <h3>{step.name}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
          <p className="demo-disclaimer">
            Publishing and narration workflow shown from your reference; these services are not
            connected yet.
          </p>
        </section>
        <section className="audience-section market-section reveal">
          {[
            {
              title: "For Authors & Publishers",
              dark: true,
              kicker: "Publish with confidence",
              items: [
                "No upfront inventory, instant global audio",
                "Edit extracted text before generation",
                "Chapter-level retry and quality review",
                "Transparent sales, 70% royalty, M-Pesa payouts",
                "Institutional accounts for schools & churches",
              ],
            },
            {
              title: "For Listeners",
              dark: false,
              kicker: "Listen on your terms",
              items: [
                "Resume from last position across devices",
                "15s skip, speed 0.75x–2.0x, sleep timer",
                "Bookmarks, favourites, offline where licensed",
                "Kenyan English, Swahili, French voices",
                "Own your purchases — listen rights explained",
              ],
            },
          ].map((a) => (
            <div className={`audience-column${a.dark ? " audience-dark" : ""}`} key={a.title}>
              <p className="text-xs uppercase tracking-[0.18em] text-primary/80">{a.kicker}</p>
              <h2 className="mt-1">{a.title}</h2>
              <ul>
                {a.items.map((item) => (
                  <li key={item}>
                    <CheckCircle size={17} />
                    {item}
                  </li>
                ))}
              </ul>
              <Button variant={a.dark ? "marketOutline" : "marketNavy"} asChild>
                <Link to={a.dark ? "/auth" : "/explore"}>
                  {a.dark ? "Start Publishing" : "Browse Library"}
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          ))}
        </section>
        <section className="market-section reveal">
          <div className="section-heading">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-primary/80">Simple pricing</p>
              <h2 className="mt-1 text-2xl font-semibold">Simple, Transparent Pricing</h2>
              <p>
                Publishing fees one-time. Listening pay-per-book. Commission 70/30 author/platform.
              </p>
            </div>
            <Button variant="marketNavy" asChild>
              <Link to="/pricing">
                Full pricing breakdown
                <ArrowRight />
              </Link>
            </Button>
          </div>
          <PricingCards />
          <p className="demo-disclaimer">
            Reference plans only. Checkout and payouts are not enabled.
          </p>
        </section>
        <section className="testimonial-section market-section reveal">
          <div className="section-heading">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-primary/80">
                Community voices
              </p>
              <h2 className="mt-1 text-2xl font-semibold">From the community</h2>
            </div>
            <span className="demo-label">Reference testimonials · not verified</span>
          </div>
          <div className="testimonial-grid">
            {[
              {
                quote:
                  "Narriva Read turned my Swahili manuscript into beautiful audio in 2 hours. My congregation listens while commuting.",
                name: "Pastor Grace",
                role: "Author, Saved by Grace",
              },
              {
                quote:
                  "70% share is real. I got M-Pesa payout in 48h. The chapter retry saved me from re-uploading.",
                name: "Kevin O.",
                role: "Business Author",
              },
              {
                quote:
                  "Finally African voices that sound like us. Sleep timer and bookmarks are Spotify-level polished.",
                name: "Amina Yusuf",
                role: "Listener & CEO",
              },
            ].map((t) => (
              <article className="testimonial" key={t.name}>
                <span className="testimonial-stars">★★★★★</span>
                <p>“{t.quote}”</p>
                <strong>{t.name}</strong>
                <small> · {t.role}</small>
              </article>
            ))}
          </div>
        </section>
        <section className="closing-band reveal">
          <BookOpen size={32} />
          <h2>Every story deserves to be heard.</h2>
          <Button variant="marketGold" asChild>
            <Link to="/explore">
              Find your next listen
              <ArrowRight />
            </Link>
          </Button>
        </section>
        <BookDialog book={book} onClose={() => setBook(null)} />
      </div>
    </Marketplace>
  );
}
