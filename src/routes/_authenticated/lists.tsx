import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/brand";
import { AddToList } from "@/components/add-to-list";
import { Button } from "@/components/ui/button";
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
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { pageHead } from "@/lib/page-head";
import { getBookLink } from "@/lib/library.functions";

export const Route = createFileRoute("/_authenticated/lists")({
  head: () =>
    pageHead(
      "My reading lists — Narriva Read",
      "Your saved books and personal reading lists on Narriva Read.",
    ),
  component: Lists,
});

type ListRowData = { id: string; name: string; is_public: boolean };

function ListRow({ list, onUpdated }: { list: ListRowData; onUpdated: () => void }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(list.name);

  async function save() {
    const { error } = await supabase.from("reading_lists").update({ name }).eq("id", list.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("List renamed");
    setEditing(false);
    onUpdated();
  }

  return (
    <div className="flex items-center gap-2">
      {editing ? (
        <>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded border px-2 py-1 text-sm"
            aria-label="List name"
          />
          <Button size="sm" onClick={save}>
            Save
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(false);
              setName(list.name);
            }}
          >
            Cancel
          </Button>
        </>
      ) : (
        <>
          <span className="font-medium">{list.name}</span>
          <button
            type="button"
            className="text-xs text-muted-foreground hover:underline"
            onClick={() => setEditing(true)}
          >
            Rename
          </button>
        </>
      )}
    </div>
  );
}

function Lists() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [newList, setNewList] = useState("");
  const link = useServerFn(getBookLink);
  const refreshLists = () => void qc.invalidateQueries({ queryKey: ["reading-lists"] });

  const lists = useQuery({
    staleTime: 30_000,
    queryKey: ["reading-lists", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reading_lists")
        .select(
          "id,name,is_public,created_at,reading_list_items(book_id,added_at,books(id,title,author,format,kind,file_size,status))",
        )
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const createList = useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase.from("reading_lists").insert({ user_id: user.id, name });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewList("");
      toast.success("List created.");
      void qc.invalidateQueries({ queryKey: ["reading-lists"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not create the list."),
  });

  const removeItem = useMutation({
    mutationFn: async ({ listId, bookId }: { listId: string; bookId: string }) => {
      const { error } = await supabase
        .from("reading_list_items")
        .delete()
        .eq("list_id", listId)
        .eq("book_id", bookId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Removed from the list.");
      void qc.invalidateQueries({ queryKey: ["reading-lists"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not remove this book."),
  });

  async function open(id: string) {
    try {
      const { url } = await link({ data: { bookId: id, download: false } });
      window.open(url, "_blank", "noopener");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open this book.");
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <Brand />
          <div className="flex gap-2">
            <Button variant="studioNav" asChild>
              <Link to="/library">Library</Link>
            </Button>
            <Button variant="studioNav" asChild>
              <Link to="/account">Account</Link>
            </Button>
          </div>
        </div>
        <h1 className="text-3xl font-semibold">My reading lists</h1>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const name = newList.trim();
            if (name) createList.mutate(name);
          }}
        >
          <Input
            placeholder="New list name"
            value={newList}
            onChange={(e) => setNewList(e.target.value)}
          />
          <Button variant="studio" type="submit" disabled={createList.isPending || !newList.trim()}>
            Create list
          </Button>
        </form>
        {lists.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-border bg-card p-4">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="mt-3 h-12 w-full" />
              </div>
            ))}
          </div>
        ) : !lists.data?.length ? (
          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="font-medium">No lists yet</p>
            <p className="text-sm text-muted-foreground">
              Create a list here, or save books straight from the library.
            </p>
          </div>
        ) : (
          lists.data.map((list) => {
            const items = [...(list.reading_list_items ?? [])].sort((a, b) =>
              b.added_at.localeCompare(a.added_at),
            );
            return (
              <section key={list.id} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ListRow list={list} onUpdated={refreshLists} />
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const { error } = await supabase
                          .from("reading_lists")
                          .update({ is_public: !list.is_public })
                          .eq("id", list.id);
                        if (error) {
                          toast.error(error.message);
                          return;
                        }
                        toast.success(
                          list.is_public ? "List is now private" : "List is now public",
                        );
                        refreshLists();
                      }}
                    >
                      {list.is_public ? "Make private" : "Make public"}
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="destructive">
                          Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this list?</AlertDialogTitle>
                          <AlertDialogDescription>
                            The list and its saved books will be removed. Books themselves are not
                            deleted.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={async () => {
                              const { error } = await supabase
                                .from("reading_lists")
                                .delete()
                                .eq("id", list.id);
                              if (error) {
                                toast.error(error.message);
                                return;
                              }
                              toast.success("List deleted");
                              refreshLists();
                            }}
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
                <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                  {items.map(
                    (item) =>
                      item.books && (
                        <li
                          key={item.book_id}
                          className="flex flex-wrap items-center justify-between gap-2 p-4"
                        >
                          <div>
                            <p className="font-medium">{item.books.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.books.author || "Unknown author"} ·{" "}
                              {item.books.kind === "audiobook"
                                ? "Audiobook"
                                : item.books.format.toUpperCase()}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <AddToList bookId={item.book_id} />
                            {item.books.status === "ready" &&
                              (item.books.kind === "audiobook" ? (
                                <Button variant="studio" size="sm" asChild>
                                  <Link
                                    to="/listen/$bookId"
                                    params={{ bookId: item.book_id }}
                                    preload="intent"
                                  >
                                    Listen
                                  </Link>
                                </Button>
                              ) : (
                                <Button
                                  variant="studio"
                                  size="sm"
                                  onClick={() => void open(item.book_id)}
                                >
                                  Read
                                </Button>
                              ))}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                removeItem.mutate({ listId: list.id, bookId: item.book_id })
                              }
                            >
                              Remove
                            </Button>
                          </div>
                        </li>
                      ),
                  )}
                  {items.length === 0 && (
                    <li className="p-4 text-sm text-muted-foreground">
                      Nothing saved here yet — use Save on any book in the library.
                    </li>
                  )}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </main>
  );
}
