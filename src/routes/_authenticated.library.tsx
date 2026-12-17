import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/brand";
import { AddToList } from "@/components/add-to-list";
import { DownloadBook } from "@/components/download-book";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StarRatingInput } from "@/components/rating";
import { CoverImage } from "@/components/cover-image";
import { pageHead } from "@/lib/page-head";
import { useCoverUrls, useRoles } from "@/lib/covers";
import { ilikePattern } from "@/lib/utils";
import { BookOpen, Headphones } from "lucide-react";
import { BookRecommender } from "@/components/book-recommender";

export const Route = createFileRoute("/_authenticated/library")({
  head: () =>
    pageHead(
      "Library — Narriva Read",
      "Browse and read books in the Narriva Read members library.",
    ),
  component: Library,
});

function Library() {
  const { user } = Route.useRouteContext();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState<"all" | "ebook" | "audiobook">("all");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const access = useRoles(user.id);
  const books = useQuery({
    enabled: Boolean(access.data?.member || access.data?.admin),
    staleTime: 30_000,
    queryKey: ["books", search, page, kind],
    queryFn: async () => {
      let q = supabase
        .from("books")
        .select("id,title,author,format,kind,category,cover_url,file_size", { count: "exact" })
        .eq("status", "ready")
        .eq("review_status", "approved")
        .order("title")
        .range(page * 50, page * 50 + 49);
      if (search.trim()) q = q.ilike("title", ilikePattern(search.trim()));
      if (kind !== "all") q = q.eq("kind", kind);
      const { data, error, count } = await q;
      if (error) throw error;
      return { rows: data, count: count ?? 0 };
    },
  });
  const covers = useCoverUrls(books.data?.rows.map((b) => b.cover_url) ?? []);
  const saved = useQuery({
    staleTime: 30_000,
    queryKey: ["saved-books", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reading_list_items")
        .select("book_id,reading_lists!inner(user_id)")
        .eq("reading_lists.user_id", user.id);
      if (error) throw error;
      return new Set(data.map((r) => r.book_id));
    },
  });
  const myRatings = useQuery({
    staleTime: 30_000,
    queryKey: ["my-ratings", user.id],
    enabled: Boolean(access.data?.member || access.data?.admin),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_ratings")
        .select("book_id,rating")
        .eq("user_id", user.id);
      if (error) throw error;
      return Object.fromEntries(data.map((r) => [r.book_id, r.rating]));
    },
  });
  const progress = useQuery({
    staleTime: 30_000,
    queryKey: ["reading-progress-list", user.id],
    enabled: Boolean(access.data?.member || access.data?.admin),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reading_progress")
        .select("book_id,percent")
        .eq("user_id", user.id);
      if (error) throw error;
      return new Map<string, number>(data.map((row) => [row.book_id, Number(row.percent) || 0]));
    },
  });

  async function save(bookId: string) {
    try {
      let { data: list } = await supabase
        .from("reading_lists")
        .select("id")
        .eq("user_id", user.id)
        .eq("name", "Saved books")
        .maybeSingle();
      if (!list) {
        const { data: created, error } = await supabase
          .from("reading_lists")
          .insert({ user_id: user.id, name: "Saved books" })
          .select("id")
          .single();
        if (error) throw error;
        list = created;
      }
      const { error } = await supabase
        .from("reading_list_items")
        .insert({ list_id: list.id, book_id: bookId });
      if (error && error.code !== "23505") throw error;
      void queryClient.invalidateQueries({ queryKey: ["saved-books"] });
      void queryClient.invalidateQueries({ queryKey: ["reading-lists"] });
      toast.success("Saved to your books.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save this book.");
    }
  }

  const allowed = access.data?.member || access.data?.admin;
  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <Brand />
          <div className="flex gap-2">
            {access.data?.admin && (
              <Button variant="studioNav" asChild>
                <Link to="/admin">Admin</Link>
              </Button>
            )}
            {(access.data?.admin || access.data?.contributor) && (
              <Button variant="studioNav" asChild>
                <Link to="/studio">Studio</Link>
              </Button>
            )}
            <Button variant="studioNav" asChild>
              <Link to="/lists">My lists</Link>
            </Button>
            <Button variant="studioNav" asChild>
              <Link to="/account">Account</Link>
            </Button>
          </div>
        </div>
        <h1 className="text-3xl font-semibold">Library</h1>
        {access.isLoading ? (
          <p className="text-muted-foreground">Checking membership…</p>
        ) : !allowed ? (
          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="font-medium">Members only</p>
            <p className="text-sm text-muted-foreground">
              The library is available to paid members. Memberships are not on sale yet.
            </p>
          </div>
        ) : (
          <>
            <BookRecommender
              saved={saved.data}
              onRead={(id) => void navigate({ to: "/read/$bookId", params: { bookId: id } })}
              onSave={(id) => void save(id)}
            />
            <div className="flex flex-wrap gap-2">
              <Input
                className="min-w-0 flex-1"
                placeholder="Search titles"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
              {(["all", "ebook", "audiobook"] as const).map((k) => (
                <Button
                  key={k}
                  variant={kind === k ? "studio" : "studioNav"}
                  onClick={() => {
                    setKind(k);
                    setPage(0);
                  }}
                >
                  {k === "all" ? "All" : k === "ebook" ? "Ebooks" : "Audiobooks"}
                </Button>
              ))}
            </div>
            {books.isLoading && !books.data ? (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {Array.from({ length: 5 }).map((_, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-3 p-4">
                    <Skeleton className="h-14 w-10 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                    <Skeleton className="h-8 w-24" />
                  </li>
                ))}
              </ul>
            ) : books.isError ? (
              <div className="rounded-2xl border border-border bg-card p-6 text-center">
                <p className="font-medium">Could not load your library.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Check your connection and try again.
                </p>
                <div className="mt-4 flex justify-center">
                  <Button variant="studioNav" onClick={() => void books.refetch()}>
                    Try again
                  </Button>
                </div>
              </div>
            ) : books.data?.rows.length ? (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {books.data.rows.map((b) => {
                  const readPercent = b.kind !== "audiobook" ? progress.data?.get(b.id) : undefined;
                  return (
                    <li
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {covers.get(b.cover_url) ? (
                          <CoverImage
                            src={covers.get(b.cover_url)}
                            title={b.title}
                            className="h-14 w-10 rounded"
                          />
                        ) : (
                          <div className="flex h-14 w-10 items-center justify-center rounded bg-secondary text-muted-foreground">
                            {b.kind === "audiobook" ? (
                              <Headphones className="size-4" />
                            ) : (
                              <BookOpen className="size-4" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-medium">{b.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {b.author || "Unknown author"} ·{" "}
                            {b.kind === "audiobook"
                              ? "Audiobook"
                              : `${b.format.toUpperCase()} · ${(b.file_size / 1048576).toFixed(1)} MB`}
                            {b.category ? ` · ${b.category}` : ""}
                          </p>
                          <StarRatingInput
                            bookId={b.id}
                            value={myRatings.data?.[b.id] ?? null}
                            onChange={() =>
                              void queryClient.invalidateQueries({
                                queryKey: ["my-ratings", user.id],
                              })
                            }
                            className="mt-1"
                          />
                          {b.kind !== "audiobook" && readPercent !== undefined && (
                            <div className="mt-1 flex items-center gap-2">
                              <div className="h-1 w-24 overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full bg-primary"
                                  style={{
                                    width: `${Math.min(100, Math.max(0, readPercent))}%`,
                                  }}
                                />
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {Math.round(readPercent)}% read
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <AddToList bookId={b.id} />
                        {b.kind === "audiobook" ? (
                          <Button variant="studio" size="sm" asChild>
                            <Link to="/listen/$bookId" params={{ bookId: b.id }} preload="intent">
                              Listen
                            </Link>
                          </Button>
                        ) : (
                          <>
                            <Button variant="studio" size="sm" asChild>
                              <Link to="/read/$bookId" params={{ bookId: b.id }} preload="intent">
                                Read
                              </Link>
                            </Button>
                            <DownloadBook bookId={b.id} kind={b.kind} />
                          </>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={saved.data?.has(b.id)}
                          onClick={() => void save(b.id)}
                        >
                          {saved.data?.has(b.id) ? "Saved" : "Save"}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="rounded-2xl border border-border bg-card p-6 text-center">
                <p className="font-medium">
                  {search.trim() ? "No books match that search" : "Your library is empty"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {search.trim()
                    ? "Try a different title or author."
                    : "Approved books for your account will appear here. Check your membership or ask an administrator if nothing shows up."}
                </p>
                <div className="mt-4 flex justify-center">
                  {search.trim() ? (
                    <Button
                      variant="studioNav"
                      onClick={() => {
                        setSearch("");
                        setPage(0);
                      }}
                    >
                      Clear search
                    </Button>
                  ) : (
                    <Button variant="studio" asChild>
                      <Link to="/account">Membership & account</Link>
                    </Button>
                  )}
                </div>
              </div>
            )}
            {books.data && books.data.count > 50 && (
              <div className="flex gap-2">
                <Button variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button
                  variant="ghost"
                  disabled={(page + 1) * 50 >= books.data.count}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
