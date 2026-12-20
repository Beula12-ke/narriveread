import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import {
  BookOpen,
  Headphones,
  Upload,
  ShieldCheck,
  Sparkles,
  Star,
  ArrowRight,
  Library,
  Clock,
  TrendingUp,
  Eye,
} from "lucide-react";

export const Route = createFileRoute("/how-it-works")({
  head: () =>
    pageHead(
      "How Narriva Read works — Your guide to reading and listening",
      "Learn how to browse, read, listen, contribute, and make the most of Narriva Read.",
    ),
  component: HowItWorksPage,
});

function HowItWorksPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      {/* Hero */}
      <section className="text-center">
        <p className="kicker">A quick tour</p>
        <h1 className="mt-3 text-4xl font-semibold md:text-5xl">How Narriva Read works</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
          One place for African stories — in text and in voice. Here's everything you can do and how
          each part fits together.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/explore">
            <Button variant="studio" size="lg">
              Explore the library <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link to="/auth">
            <Button variant="outline" size="lg">
              Create a free account
            </Button>
          </Link>
        </div>
      </section>

      {/* For readers */}
      <section className="mt-20">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
            <BookOpen className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="kicker">For readers</p>
            <h2 className="text-2xl font-semibold">Discover, read, and listen</h2>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StepCard
            icon={<Library className="h-5 w-5" />}
            title="Browse the catalogue"
            body="Search by title or author, filter by category or language, and see what's featured today."
          />
          <StepCard
            icon={<BookOpen className="h-5 w-5" />}
            title="Read ebooks"
            body="Open any ebook to read in the browser. Your page is saved automatically — pick up where you left off."
          />
          <StepCard
            icon={<Headphones className="h-5 w-5" />}
            title="Listen to audiobooks"
            body="Play narrated books with adjustable speed, skip buttons, and resume. Use the arrow keys while playing."
          />
          <StepCard
            icon={<Star className="h-5 w-5" />}
            title="Rate and save"
            body="Rate books you love, save them to reading lists, and mark favourites for later."
          />
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <FeatureRow
            icon={<Clock className="h-5 w-5" />}
            title="Automatic progress"
            body="We remember exactly where you stopped — in every book, every chapter."
          />
          <FeatureRow
            icon={<TrendingUp className="h-5 w-5" />}
            title="Reading streaks & stats"
            body="Watch your streak grow each day you read or listen. See your listening time on your account page."
          />
          <FeatureRow
            icon={<Eye className="h-5 w-5" />}
            title="Three reading modes"
            body="Switch between Light, Dark, and Eye protection — whichever is easiest on your eyes."
          />
        </div>
      </section>

      {/* For contributors */}
      <section className="mt-20">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
            <Upload className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="kicker">For contributors</p>
            <h2 className="text-2xl font-semibold">Publish your stories</h2>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <StepNumber
            number="1"
            title="Apply"
            body="Sign in, open your account page, and submit a short note about what you'd like to publish."
          />
          <StepNumber
            number="2"
            title="Get approved"
            body="An admin reviews your application. Once approved you unlock the Studio."
          />
          <StepNumber
            number="3"
            title="Upload"
            body="In the Studio, add your title, description, cover, and files — ebook (PDF / EPUB) or audiobook (MP3 / M4A)."
          />
          <StepNumber
            number="4"
            title="Go live"
            body="After admin review, your book appears in the catalogue, ready to be read or listened to."
          />
        </div>

        <div className="mt-8 flex justify-center">
          <Link to="/auth">
            <Button variant="studio" size="lg">
              Apply as a contributor <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* For members */}
      <section className="mt-20">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="kicker">For members</p>
            <h2 className="text-2xl font-semibold">Unlock the whole library</h2>
          </div>
        </div>

        <p className="max-w-2xl text-muted-foreground">
          A free account lets you browse and start reading. An active membership unlocks the full
          catalogue — every ebook and every audiobook, as often as you like.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <StepCard
            icon={<Sparkles className="h-5 w-5" />}
            title="All books"
            body="Read and listen to everything on the platform, with no limits."
          />
          <StepCard
            icon={<Headphones className="h-5 w-5" />}
            title="Full audio"
            body="Every chapter of every audiobook, with high-quality streaming."
          />
          <StepCard
            icon={<BookOpen className="h-5 w-5" />}
            title="Downloads"
            body="Download ebooks to read offline whenever you need to."
          />
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/pricing">
            <Button variant="studio">
              See plans <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Closing */}
      <section className="mt-20 rounded-2xl border bg-card p-8 text-center">
        <h2 className="text-2xl font-semibold">Ready to start?</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Create a free account and dive into the catalogue — or read our FAQ if you have questions.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/auth">
            <Button variant="studio">Create account</Button>
          </Link>
          <Link to="/help">
            <Button variant="outline">Read the FAQ</Button>
          </Link>
        </div>
      </section>
    </main>
  );
}

function StepCard({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="card-elevated p-5">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icon}
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function FeatureRow({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex gap-3 rounded-lg border bg-card p-4">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icon}
      </div>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

function StepNumber({ number, title, body }: { number: string; title: string; body: string }) {
  return (
    <div className="relative rounded-lg border bg-card p-5">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
        {number}
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
