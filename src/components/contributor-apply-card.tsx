import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { applyAsContributor, myContributorStatus } from "@/lib/contributor.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

type ContributorStatus = {
  application: {
    status: string;
    message: string;
    created_at: string;
    reviewed_at: string | null;
  } | null;
  isContributor: boolean;
};

export function ContributorApplyCard() {
  const qc = useQueryClient();
  const [message, setMessage] = useState("");

  const { data, isLoading } = useQuery<ContributorStatus>({
    queryKey: ["my-contributor-status"],
    staleTime: 60_000,
    queryFn: () => myContributorStatus(),
  });

  const apply = useMutation({
    mutationFn: () => applyAsContributor({ data: { message } }),
    onSuccess: () => {
      toast.success("Application submitted — an admin will review it shortly.");
      setMessage("");
      qc.invalidateQueries({ queryKey: ["my-contributor-status"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Couldn't submit"),
  });

  if (isLoading)
    return <div className="rounded-lg border p-4 text-sm text-muted-foreground">Loading…</div>;

  if (data?.isContributor) {
    return (
      <div className="rounded-lg border bg-primary/5 p-4">
        <p className="font-semibold">You're a contributor</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload books and audiobooks from the studio. Submissions go live after admin review.
        </p>
        <Link to="/studio">
          <Button className="mt-3" variant="studio">
            Open studio
          </Button>
        </Link>
      </div>
    );
  }

  if (data?.application?.status === "pending") {
    return (
      <div className="rounded-lg border bg-muted/40 p-4">
        <p className="font-semibold">Application pending</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Submitted {new Date(data.application.created_at ?? Date.now()).toLocaleDateString()}. An
          admin will review it soon.
        </p>
      </div>
    );
  }

  if (data?.application?.status === "rejected") {
    return (
      <div className="rounded-lg border border-destructive/40 p-4">
        <p className="font-semibold">Previous application was not approved</p>
        <p className="mt-1 text-sm text-muted-foreground">
          You can submit a new application below.
        </p>
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            apply.mutate();
          }}
        >
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us about yourself and what you plan to publish"
            className="min-h-[100px]"
          />
          <Button type="submit" disabled={apply.isPending || message.length < 10}>
            {apply.isPending ? "Submitting…" : "Submit application"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="rounded-lg border p-4">
      <p className="font-semibold">Become a contributor</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Publish your own books and audiobooks. Tell us a little about yourself.
      </p>
      <form
        className="mt-3 space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          apply.mutate();
        }}
      >
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about yourself and what you plan to publish"
          className="min-h-[100px]"
        />
        <Button type="submit" disabled={apply.isPending || message.length < 10}>
          {apply.isPending ? "Submitting…" : "Submit application"}
        </Button>
      </form>
    </div>
  );
}
