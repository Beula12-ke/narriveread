"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { mySubmissions, deleteBook } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type Row = {
  id: string;
  title: string;
  author: string;
  cover_url: string;
  kind: string;
  status: string;
  review_status: string;
  review_note: string;
  created_at: string;
  updated_at: string;
};

export function MySubmissions() {
  const qc = useQueryClient();

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["my-submissions"],
    staleTime: 30_000,
    queryFn: () => mySubmissions() as Promise<Row[]>,
  });

  const del = useMutation({
    mutationFn: (bookId: string) => deleteBook({ data: { bookId } }),
    onSuccess: () => {
      toast.success("Deleted");
      qc.invalidateQueries({ queryKey: ["my-submissions"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Couldn't delete"),
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
          <BookOpen className="h-7 w-7 text-primary" />
        </div>
        <h3 className="mt-4 text-lg font-semibold">No submissions yet</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Your uploads will appear here with their review status.
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {rows.map((r) => (
        <li key={r.id} className="grid gap-4 p-4 sm:grid-cols-[64px_1fr_auto]">
          <div className="aspect-[2/3] w-16 overflow-hidden rounded border bg-muted">
            {r.cover_url ? (
              <img src={r.cover_url} alt={r.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                {r.title.charAt(0)}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="line-clamp-1 font-medium">{r.title}</p>
              <span className="rounded bg-muted px-2 py-0.5 text-[10px] uppercase">{r.kind}</span>
              <span
                className={
                  r.review_status === "approved"
                    ? "badge-status-paid"
                    : r.review_status === "rejected"
                    ? "rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700"
                    : "badge-status-pending"
                }
              >
                {r.review_status}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {r.author || "Unknown"} · status: {r.status}
            </p>
            {r.review_status === "rejected" && r.review_note && (
              <p className="mt-2 rounded bg-red-50 p-2 text-xs text-red-900">
                Admin note: {r.review_note}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link to="/studio/$bookId" params={{ bookId: r.id }}>
              <Button size="sm" variant="outline">
                <Pencil className="mr-2 h-4 w-4" /> Edit
              </Button>
            </Link>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="ghost" aria-label="Delete">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this submission?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently removes the book and its files. Cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => del.mutate(r.id)}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </li>
      ))}
    </ul>
  );
}
