import { useState } from "react";
import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { Mail, Send, CheckCircle } from "lucide-react";
import { Marketplace } from "@/components/marketplace";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/page-head";
import { submitContact } from "@/lib/contact.functions";

export const Route = createFileRoute("/contact")({
  head: () =>
    pageHead(
      "Contact Us — Narriva Read",
      "Get in touch with the Narriva Read team about publishing, listening, or your account.",
    ),
  component: Contact,
});

function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    try {
      await submitContact({
        data: { name: name.trim(), email: email.trim(), message: message.trim() },
      });
      setName("");
      setEmail("");
      setMessage("");
      setStatus("sent");
      toast.success("Message sent. Thank you!");
    } catch (error) {
      setStatus("error");
      toast.error(
        error instanceof Error ? error.message : "Couldn't send your message. Please try again.",
      );
    }
  }

  return (
    <Marketplace>
      <section className="pricing-intro">
        <h1>Talk to us</h1>
        <p>
          Questions about publishing your book, listening, or your account? Send a message and the
          Narriva Read team will reply by email.
        </p>
      </section>
      <section className="market-section" style={{ maxWidth: 640 }}>
        {status === "sent" ? (
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-6 text-center">
            <CheckCircle className="mx-auto mb-2 text-primary" size={28} />
            <h2 className="text-lg font-semibold">Message sent</h2>
            <p className="text-sm text-market-ink/70">
              Thank you, {name.split(" ")[0] || "friend"}. We'll get back to you at {email}.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <label className="grid gap-1 text-sm font-medium">
              Your name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-md border border-market-border bg-market-surface px-3 py-2 text-market-ink placeholder:text-[color:var(--market-muted)] focus:border-market-navy focus:outline-none focus:ring-2 focus:ring-market-gold/60"
                placeholder="Jane Achieng"
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Email address
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-md border border-market-border bg-market-surface px-3 py-2 text-market-ink placeholder:text-[color:var(--market-muted)] focus:border-market-navy focus:outline-none focus:ring-2 focus:ring-market-gold/60"
                placeholder="you@example.com"
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Message
              <textarea
                required
                minLength={10}
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="rounded-md border border-market-border bg-market-surface px-3 py-2 text-market-ink placeholder:text-[color:var(--market-muted)] focus:border-market-navy focus:outline-none focus:ring-2 focus:ring-market-gold/60"
                placeholder="How can we help?"
              />
            </label>
            {status === "error" && (
              <p className="text-sm text-destructive">
                Something went wrong sending your message. Please try again.
              </p>
            )}
            <Button variant="marketGold" size="lg" disabled={status === "sending"}>
              {status === "sending" ? (
                "Sending…"
              ) : (
                <>
                  <Send size={16} /> Send message
                </>
              )}
            </Button>
          </form>
        )}
        <p className="mt-6 flex items-center gap-2 text-sm text-market-ink/70">
          <Mail size={15} /> We reply within 1–2 working days.
        </p>
      </section>
    </Marketplace>
  );
}
