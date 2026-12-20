import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead("Privacy Policy — Narriva Read", "How Narriva Read handles your personal data."),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Link
        to="/"
        className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to home
      </Link>

      <h1 className="text-4xl font-semibold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated:{" "}
        {new Date().toLocaleDateString("en-KE", { year: "numeric", month: "long", day: "numeric" })}
      </p>

      <div className="prose prose-invert mt-10 max-w-none space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-xl font-semibold">What we collect</h2>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-muted-foreground">
            <li>
              Account information: email address, display name, and (if you sign in with Google)
              your Google profile basics.
            </li>
            <li>
              Usage data: books you open, reading and listening progress, ratings, and reading
              lists.
            </li>
            <li>
              Payment records: amount, currency, and status of purchases (card details are handled
              by our payment provider — we do not store them).
            </li>
            <li>Technical data: IP address and browser type, for security and diagnostics.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold">How we use it</h2>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-muted-foreground">
            <li>To run your account and keep you signed in.</li>
            <li>To remember your reading position, streaks, and lists.</li>
            <li>To process purchases and memberships.</li>
            <li>To detect abuse and keep the platform secure.</li>
            <li>
              To send you service emails (password reset, purchase confirmation). We do not send
              marketing emails without your consent.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Who we share with</h2>
          <p className="mt-2 text-muted-foreground">
            We use the following providers, who process data on our behalf:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-muted-foreground">
            <li>
              <strong>Supabase</strong> — database, authentication, and file storage.
            </li>
            <li>
              <strong>Vercel</strong> — hosting and delivery.
            </li>
            <li>
              <strong>Payment provider</strong> — when you make a purchase (M-Pesa or card
              processor).
            </li>
          </ul>
          <p className="mt-2 text-muted-foreground">We do not sell your personal data.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Your rights</h2>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-muted-foreground">
            <li>Access and update your profile in the account page.</li>
            <li>Delete your account by contacting us — we will remove your data within 30 days.</li>
            <li>Export your reading lists and progress by requesting a copy.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Cookies</h2>
          <p className="mt-2 text-muted-foreground">
            We use only essential cookies to keep you signed in and to remember your theme
            preference. We do not use advertising cookies.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Contact</h2>
          <p className="mt-2 text-muted-foreground">
            Privacy questions?{" "}
            <Link to="/contact" className="text-primary underline">
              Contact us
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
