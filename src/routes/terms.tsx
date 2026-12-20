import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/terms")({
  head: () =>
    pageHead("Terms of Service — Narriva Read", "Terms and conditions for using Narriva Read."),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Link
        to="/"
        className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to home
      </Link>

      <h1 className="text-4xl font-semibold">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated:{" "}
        {new Date().toLocaleDateString("en-KE", { year: "numeric", month: "long", day: "numeric" })}
      </p>

      <div className="prose prose-invert mt-10 max-w-none space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-xl font-semibold">1. Acceptance</h2>
          <p className="mt-2 text-muted-foreground">
            By creating an account or using Narriva Read, you agree to these terms. If you do not
            agree, please do not use the service.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">2. Your account</h2>
          <p className="mt-2 text-muted-foreground">
            You are responsible for keeping your login credentials secure. Do not share your
            account. You must provide accurate information when signing up. We may suspend accounts
            that violate these terms.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">3. Content and rights</h2>
          <p className="mt-2 text-muted-foreground">
            All books, audiobooks, and other content on Narriva Read are protected by copyright. You
            may read and listen for personal, non-commercial use only. Reproducing, redistributing,
            or reselling content is prohibited.
          </p>
          <p className="mt-2 text-muted-foreground">
            If you publish content as a contributor, you confirm that you own or have permission to
            distribute it. You retain ownership of your content; by publishing you grant Narriva
            Read a non-exclusive licence to display and distribute it on the platform.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">4. Memberships and payments</h2>
          <p className="mt-2 text-muted-foreground">
            Some features require a paid membership. Prices are shown before purchase. Payments are
            processed by third-party providers; we do not store your card details.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">5. Acceptable use</h2>
          <p className="mt-2 text-muted-foreground">
            Do not attempt to gain unauthorised access, scrape content, upload malicious files, or
            use the service in a way that harms other users or the platform.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">6. Termination</h2>
          <p className="mt-2 text-muted-foreground">
            You may delete your account at any time. We may suspend or terminate accounts that
            violate these terms.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">7. Changes</h2>
          <p className="mt-2 text-muted-foreground">
            We may update these terms. If we make significant changes, we will notify you by email
            or in the app.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">8. Contact</h2>
          <p className="mt-2 text-muted-foreground">
            Questions?{" "}
            <Link to="/contact" className="text-primary underline">
              Get in touch
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
