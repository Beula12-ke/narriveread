import { createFileRoute } from "@tanstack/react-router";
import { Marketplace, PricingCards } from "@/components/marketplace";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/pricing")({
  head: () =>
    pageHead(
      "Publishing Pricing — Narriva Read",
      "Compare Basic, Pro and Enterprise publishing plans for Narriva Read.",
    ),
  component: Pricing,
});
function Pricing() {
  return (
    <Marketplace>
      <section className="pricing-intro">
        <h1>Pricing that respects authors</h1>
        <p>
          Publishing fees cover AI generation, storage, streaming, and M-Pesa integration. You keep
          70% of every sale. Platform 30% covers payments, support, discovery.
        </p>
        <div className="pricing-facts">
          <div>
            <small>Publishing Fee</small>
            <strong>From KSh 1,500</strong>
            <small>One-time, includes VAT 16% shown at checkout</small>
          </div>
          <div>
            <small>Author Share</small>
            <strong>70% net</strong>
            <small>After M-Pesa/Card gateway fees (~1.5%)</small>
          </div>
          <div className="refund-fact">
            <strong>Refund & Rights</strong>
            <p>
              Listeners refund within 24h if &lt;10% listened. Authors retain copyright — Narriva
              Read gets non-exclusive audio distribution.
            </p>
          </div>
        </div>
      </section>
      <PricingCards />
      <p className="demo-disclaimer">
        Reference pricing for preview only. Publishing, payments, payouts, refunds and service
        guarantees are not yet available.
      </p>
      <section className="pricing-faq">
        <h2>Publishing questions</h2>
        <details>
          <summary>Is this a subscription?</summary>
          <p>The reference plans use a one-time fee per book, not a monthly subscription.</p>
        </details>
        <details>
          <summary>Who owns the copyright?</summary>
          <p>
            The reference model keeps copyright with the author and proposes non-exclusive audio
            distribution.
          </p>
        </details>
        <details>
          <summary>Can I pay or publish today?</summary>
          <p>
            Not yet. You can create an account and access your existing library. Publishing and
            payment services still need to be connected.
          </p>
        </details>
      </section>
    </Marketplace>
  );
}
