import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/page-head";
import { getBookLink } from "@/lib/library.functions";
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
  const [msg, setMsg] = useState("");
  const link = useServerFn(getBookLink);
  const access = useRoles(user.id);
  const books = useQuery({
    enabled: Boolean(access.data?.member || access.data?.admin),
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

  async function save(bookId: string) {
    setMsg("");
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
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save this book.");
    }
  }

  async function open(id: string, download: boolean) {
    setMsg("");
    try {
      const { url } = await link({ data: { bookId: id, download } });
      window.open(url, "_blank", "noopener");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not open this book.");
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
              onRead={(id, d) => void open(id, d)}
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
            {msg && (
              <p role="alert" className="text-sm text-destructive">
                {msg}
              </p>
            )}
            <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
              {books.data?.rows.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {covers.get(b.cover_url) ? (
                      <img
                        src={covers.get(b.cover_url)}
                        alt=""
                        className="h-14 w-10 rounded object-cover"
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
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {b.kind === "audiobook" ? (
                      <Button variant="studio" size="sm" asChild>
                        <Link to="/listen/$bookId" params={{ bookId: b.id }}>
                          Listen
                        </Link>
                      </Button>
                    ) : (
                      <>
                        <Button variant="studio" size="sm" onClick={() => void open(b.id, false)}>
                          Read
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void open(b.id, true)}>
                          Download
                        </Button>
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
              ))}
              {books.data?.rows.length === 0 && (
                <li className="p-4 text-sm text-muted-foreground">No books found.</li>
              )}
            </ul>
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
