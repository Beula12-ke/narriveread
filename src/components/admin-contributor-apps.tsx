import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { listContributorApplications, reviewContributorApplication } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type App = {
  user_id: string;
  email: string;
  message: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
};

export function AdminContributorApps() {
  const qc = useQueryClient();

  const { data: apps = [], isLoading } = useQuery({
    queryKey: ["contributor-applications"],
    staleTime: 30_000,
    queryFn: () => listContributorApplications() as Promise<App[]>,
  });

  const review = useMutation({
    mutationFn: (input: { userId: string; decision: "approve" | "reject"; note?: string }) =>
      reviewContributorApplication({ data: input }),
    onSuccess: () => {
      toast.success("Application updated");
      qc.invalidateQueries({ queryKey: ["contributor-applications"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading applications…</p>;
  if (apps.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No contributor applications yet.
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {apps.map((a) => (
        <li key={a.user_id} className="grid gap-3 p-4 md:grid-cols-[1fr_auto]">
          <div>
            <p className="font-medium">{a.email || a.user_id.slice(0, 8)}</p>
            <p className="text-xs text-muted-foreground">
              Submitted {new Date(a.created_at).toLocaleDateString()} · {a.status}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm">{a.message}</p>
          </div>
          <div className="flex flex-col gap-2">
            {a.status !== "approved" && (
              <Button
                size="sm"
                onClick={() => review.mutate({ userId: a.user_id, decision: "approve" })}
                disabled={review.isPending}
              >
                Approve
              </Button>
            )}
            {a.status !== "rejected" && (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  const note = prompt("Optional note to the applicant");
                  if (note === null) return;
                  review.mutate({ userId: a.user_id, decision: "reject", note });
                }}
                disabled={review.isPending}
              >
                Reject
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
