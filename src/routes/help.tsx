import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ArrowRight, Mail } from "lucide-react";

export const Route = createFileRoute("/help")({
  head: () =>
    pageHead(
      "Help & FAQ — Narriva Read",
      "Common questions about reading, listening, contributing, and your account.",
    ),
  component: HelpPage,
});

function HelpPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <p className="kicker">Support</p>
      <h1 className="mt-3 text-4xl font-semibold">Help & FAQ</h1>
      <p className="mt-3 text-muted-foreground">
        Everything you need to know about using Narriva Read. Can't find your answer? Reach out from
        the{" "}
        <Link to="/contact" className="text-primary underline">
          contact page
        </Link>
        .
      </p>

      {/* Getting started */}
      <FAQGroup title="Getting started">
        <FaqItem q="How do I create an account?">
          <p>
            Open the sign-in page and pick <strong>Create account</strong>. Enter your email, a
            strong password (8+ characters with a number and a symbol), and a display name. We'll
            send a confirmation email — click the link, then sign in.
          </p>
          <p>
            You can also sign up with Google using the <strong>Continue with Google</strong> button
            on the sign-in page.
          </p>
        </FaqItem>

        <FaqItem q="I forgot my password. How do I reset it?">
          <p>
            On the sign-in page, click <strong>Forgot password?</strong>. Enter your email and we'll
            send you a reset link. Follow it to set a new password.
          </p>
        </FaqItem>

        <FaqItem q="Can I use Narriva on my phone?">
          <p>
            Yes — the site works in any modern mobile browser. Open it in Chrome, Safari, or
            Firefox. No app installation needed.
          </p>
        </FaqItem>
      </FAQGroup>

      {/* Reading & listening */}
      <FAQGroup title="Reading & listening">
        <FaqItem q="How do I start reading or listening to a book?">
          <p>
            From the catalogue, open any book and click <strong>Read</strong> or{" "}
            <strong>Listen</strong> depending on its format. You'll need an active membership to
            access books after the free preview.
          </p>
        </FaqItem>

        <FaqItem q="Is my progress saved automatically?">
          <p>
            Yes. As you read ebooks or listen to audiobooks, your position is saved automatically.
            When you come back, you'll resume exactly where you left off.
          </p>
          <p>
            You'll see your in-progress books on the home page under{" "}
            <strong>Continue reading</strong> and <strong>Continue listening</strong>.
          </p>
        </FaqItem>

        <FaqItem q="How do I change the playback speed of an audiobook?">
          <p>
            In the audio player, use the speed selector (0.75×, 1×, 1.25×, 1.5×, 2×). Your
            preference is saved and applied to every chapter.
          </p>
        </FaqItem>

        <FaqItem q="Can I read or listen offline?">
          <p>
            Ebooks can be downloaded from your library page after you've saved them. Audiobooks
            stream from the server — we recommend a stable internet connection for smooth playback.
          </p>
        </FaqItem>

        <FaqItem q="How do I add a book to a reading list?">
          <p>
            On any book card, click the bookmark icon to add it to a list. You can create a new list
            on the spot. Manage your lists from the <strong>My lists</strong> page.
          </p>
        </FaqItem>
      </FAQGroup>

      {/* Contributing */}
      <FAQGroup title="Contributing">
        <FaqItem q="How do I become a contributor?">
          <p>
            Sign in, go to your <strong>Account</strong> page, and submit the contributor
            application form. An admin will review it and notify you when you're approved.
          </p>
          <p>
            Once approved, you'll have access to the <strong>Studio</strong> where you can upload
            ebooks and audiobooks.
          </p>
        </FaqItem>

        <FaqItem q="What file formats do you accept?">
          <ul className="ml-5 list-disc space-y-1">
            <li>Ebooks — PDF or EPUB</li>
            <li>Audiobooks — MP3 or M4A, one file per chapter</li>
            <li>Covers — JPG, PNG, or WebP (up to 5 MB)</li>
          </ul>
        </FaqItem>

        <FaqItem q="How long does review take?">
          <p>
            Usually a day or two. You'll see the status of every submission in the{" "}
            <strong>My submissions</strong> panel at the top of the Studio — pending, approved, or
            rejected with a note.
          </p>
        </FaqItem>

        <FaqItem q="Can I edit or delete a book after publishing?">
          <p>
            You can edit or delete any submission that hasn't been approved yet. Once a book is
            live, only an admin can edit or remove it — contact support.
          </p>
        </FaqItem>
      </FAQGroup>

      {/* Membership */}
      <FAQGroup title="Membership & payments">
        <FaqItem q="What does a membership include?">
          <p>
            Full access to the entire catalogue — every ebook and every audiobook — plus offline
            downloads for ebooks. Without a membership you can browse and preview but not read or
            listen in full.
          </p>
        </FaqItem>

        <FaqItem q="How do I cancel my membership?">
          <p>
            Memberships are managed from your account. Contact us through the{" "}
            <Link to="/contact" className="text-primary underline">
              contact page
            </Link>{" "}
            and we'll process a cancellation. You keep access until the current period ends.
          </p>
        </FaqItem>
      </FAQGroup>

      {/* Account */}
      <FAQGroup title="Account & security">
        <FaqItem q="How do I change my display name or password?">
          <p>
            Open your <strong>Account</strong> page to update your display name and avatar. To
            change your password, sign out and use <strong>Forgot password?</strong> on the sign-in
            page.
          </p>
        </FaqItem>

        <FaqItem q="How do I switch between Light, Dark, and Eye protection modes?">
          <p>
            Use the theme toggle in the bottom-right corner of any page (moon / sun / eye icon). Or
            open your <strong>Account</strong> page → Appearance. Your choice is remembered across
            devices.
          </p>
        </FaqItem>

        <FaqItem q="How do I delete my account?">
          <p>
            Contact us through the{" "}
            <Link to="/contact" className="text-primary underline">
              contact page
            </Link>{" "}
            with the email you signed up with. We'll remove your data within 30 days.
          </p>
        </FaqItem>

        <FaqItem q="Someone else accessed my account — what should I do?">
          <p>
            Reset your password immediately using <strong>Forgot password?</strong> on the sign-in
            page, then contact support so we can investigate.
          </p>
        </FaqItem>
      </FAQGroup>

      {/* Bottom CTA */}
      <section className="mt-16 rounded-2xl border bg-card p-8 text-center">
        <Mail className="mx-auto h-8 w-8 text-primary" />
        <h2 className="mt-3 text-xl font-semibold">Still stuck?</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Send us a message and we'll reply as soon as we can.
        </p>
        <Link to="/contact">
          <Button variant="studio" className="mt-4">
            Contact support <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </section>
    </main>
  );
}

function FAQGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      <Accordion type="single" collapsible className="w-full">
        {children}
      </Accordion>
    </section>
  );
}

function FaqItem({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <AccordionItem value={q}>
      <AccordionTrigger className="text-left text-sm font-medium">{q}</AccordionTrigger>
      <AccordionContent className="space-y-2 text-sm text-muted-foreground">
        {children}
      </AccordionContent>
    </AccordionItem>
  );
}
