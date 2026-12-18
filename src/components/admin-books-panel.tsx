"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { moderateBook } from "@/lib/admin.functions";
import { AdminEditBookDialog } from "@/components/admin-edit-book-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Pencil } from "lucide-react";

type Book = {
  id: string;
  title: string;
  author: string;
  description: string;
  category: string;
  language: string;
  isbn: string;
  tags: string[];
  cover_url: string;
  kind: "ebook" | "audiobook";
  format: "pdf" | "epub" | "audio";
  status: string;
  review_status: string;
  featured_rank: number | null;
};

export function AdminBooksPanel() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Book | null>(null);

  const { data: books = [], isLoading } = useQuery({
    queryKey: ["admin-books"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select(
          "id,title,author,description,category,language,isbn,tags,cover_url,kind,format,status,review_status,featured_rank",
        )
        .in("review_status", ["approved", "rejected"])
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Book[];
    },
  });

  const moderate = useMutation({
    mutationFn: (input: {
      bookId: string;
      action: "archive" | "restore" | "feature" | "unfeature";
    }) => moderateBook({ data: input }),
    onSuccess: () => {
      toast.success("Updated");
      qc.invalidateQueries({ queryKey: ["admin-books"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading books…</p>;
  if (books.length === 0) return <p className="text-sm text-muted-foreground">No books yet.</p>;

  return (
    <>
      <ul className="divide-y rounded-lg border">
        {books.map((b) => (
          <li
            key={b.id}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
          >
            <div>
              <p className="font-medium">{b.title}</p>
              <p className="text-xs text-muted-foreground">
                {b.author} · {b.status}
                {b.featured_rank != null && ` · featured #${b.featured_rank}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditing(b)}
                aria-label="Edit book"
              >
                <Pencil className="h-4 w-4" />
              </Button>
              {b.status === "archived" ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => moderate.mutate({ bookId: b.id, action: "restore" })}
                >
                  Restore
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => moderate.mutate({ bookId: b.id, action: "archive" })}
                >
                  Archive
                </Button>
              )}
              {b.featured_rank == null ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => moderate.mutate({ bookId: b.id, action: "feature" })}
                >
                  Feature
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => moderate.mutate({ bookId: b.id, action: "unfeature" })}
                >
                  Unfeature
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {editing && (
        <AdminEditBookDialog
          book={editing}
          open={Boolean(editing)}
          onOpenChange={(v) => !v && setEditing(null)}
        />
      )}
    </>
  );
}
