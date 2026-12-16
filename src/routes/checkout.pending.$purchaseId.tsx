import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { confirmPurchase } from "@/lib/marketplace.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Marketplace } from "@/components/marketplace";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/checkout/pending/$purchaseId")({
  head: () => pageHead("Complete payment — Narriva Read", "Finish your purchase on Narriva Read."),
  component: Pending,
});

function Pending() {
  const { purchaseId } = useParams({ from: "/checkout/pending/$purchaseId" });
  const navigate = useNavigate();

  const { data: purchase, isLoading } = useQuery({
    queryKey: ["purchase", purchaseId],
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("purchases")
        .select("id, amount, currency, status, created_at")
        .eq("id", purchaseId)
        .maybeSingle();
      return data;
    },
  });

  const confirm = useMutation({
    mutationFn: () => confirmPurchase({ data: purchaseId }),
    onSuccess: () => {
      toast.success("Payment confirmed");
      void navigate({ to: "/library" });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Confirmation failed"),
  });

  if (isLoading) return <p className="p-8">Loading…</p>;
  if (!purchase) {
    return (
      <Marketplace>
        <div className="mx-auto max-w-md p-8 text-center">
          <p className="font-semibold">Purchase not found</p>
        </div>
      </Marketplace>
    );
  }

  return (
    <Marketplace>
      <div className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-2xl font-semibold">Complete payment</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Amount:{" "}
          <strong>
            {purchase.currency} {purchase.amount}
          </strong>
        </p>

        {purchase.status === "paid" ? (
          <p className="mt-6 rounded-lg bg-green-100 p-4 text-sm text-green-900">
            Payment already confirmed.
          </p>
        ) : (
          <>
            <div className="mt-6 rounded-lg border p-4 text-sm">
              <p className="text-muted-foreground">
                This is the placeholder payment step. In production this screen would open your
                payment provider (Safaricom M-Pesa / Stripe). For now, clicking the button below
                marks the purchase as paid so you can test the full flow.
              </p>
            </div>
            <Button
              className="mt-6 w-full"
              variant="studio"
              onClick={() => confirm.mutate()}
              disabled={confirm.isPending}
            >
              {confirm.isPending ? "Confirming…" : "Mark as paid (test mode)"}
            </Button>
          </>
        )}
      </div>
    </Marketplace>
  );
}
