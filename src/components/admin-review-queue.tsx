import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { listPendingBooks, reviewBook, bulkReviewBooks } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

type Book = {
  id: string;
  title: string;
  author: string;
  description: string;
  kind: string;
  format: string;
  category: string;
  cover_url: string;
  file_size: number;
  submitted_at: string | null;
  created_at: string;
};

export function AdminReviewQueue() {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");

  const { data: books = [], isLoading } = useQuery({
    queryKey: ["pending-books"],
    staleTime: 30_000,
    queryFn: () => listPendingBooks() as Promise<Book[]>,
  });

  const single = useMutation({
    mutationFn: (input: { bookId: string; decision: "approve" | "reject"; note?: string }) =>
      reviewBook({ data: input }),
    onSuccess: () => {
      toast.success("Review saved");
      qc.invalidateQueries({ queryKey: ["pending-books"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const bulk = useMutation({
    mutationFn: (decision: "approve" | "reject") =>
      bulkReviewBooks({ data: { bookIds: [...selected], decision, note: note || undefined } }),
    onSuccess: () => {
      toast.success("Bulk review saved");
      setSelected(new Set());
      setNote("");
      qc.invalidateQueries({ queryKey: ["pending-books"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading queue…</p>;

  if (books.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <p className="font-semibold">Review queue is empty</p>
        <p className="mt-1 text-sm text-muted-foreground">
          New submissions will appear here for approval.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 p-3">
        <Checkbox
          checked={books.length > 0 && selected.size === books.length}
          onCheckedChange={(v) => {
            if (v) setSelected(new Set(books.map((b) => b.id)));
            else setSelected(new Set());
          }}
        />
        <span className="text-sm">{selected.size} selected</span>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional rejection note (applies to bulk reject)"
          className="min-h-[36px] max-w-xs flex-1"
        />
        <Button
          size="sm"
          onClick={() => bulk.mutate("approve")}
          disabled={selected.size === 0 || bulk.isPending}
        >
          Approve selected
        </Button>
        <Button
          size="sm"
          variant="destructive"
          onClick={() => bulk.mutate("reject")}
          disabled={selected.size === 0 || bulk.isPending}
        >
          Reject selected
        </Button>
      </div>

      <ul className="divide-y rounded-lg border">
        {books.map((b) => (
          <li key={b.id} className="grid gap-4 p-4 md:grid-cols-[100px_1fr_auto]">
            <div className="flex gap-2">
              <Checkbox
                checked={selected.has(b.id)}
                onCheckedChange={(checked) => {
                  if (checked) setSelected(new Set([...selected, b.id]));
                  else {
                    const s = new Set(selected);
                    s.delete(b.id);
                    setSelected(s);
                  }
                }}
              />
              <div className="aspect-[2/3] w-16 overflow-hidden rounded border bg-muted">
                {b.cover_url ? (
                  <img src={b.cover_url} alt={b.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    {b.title.charAt(0)}
                  </div>
                )}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium">{b.title}</p>
                <span className="rounded bg-muted px-2 py-0.5 text-xs uppercase">{b.kind}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {b.author || "Unknown"} · {b.category || "Uncategorised"} ·{" "}
                {b.submitted_at
                  ? new Date(b.submitted_at).toLocaleDateString()
                  : new Date(b.created_at).toLocaleDateString()}
              </p>
              {b.description && (
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{b.description}</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Button
                size="sm"
                onClick={() => single.mutate({ bookId: b.id, decision: "approve" })}
                disabled={single.isPending}
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  const reason = prompt("Rejection reason (optional)");
                  if (reason === null) return;
                  single.mutate({ bookId: b.id, decision: "reject", note: reason });
                }}
                disabled={single.isPending}
              >
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
