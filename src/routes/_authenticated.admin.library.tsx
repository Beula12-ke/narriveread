import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { pageHead } from "@/lib/page-head";
import {
  checkDuplicates,
  completeUpload,
  createUploadTicket,
  markUploadFailed,
  storageStats,
  updateBook,
} from "@/lib/library.functions";
import { AdminReviewQueue } from "@/components/admin-review-queue";
import { AdminBooksPanel } from "@/components/admin-books-panel";
import { hashFile, sendChunks, validateBookFile, type BookFormat } from "@/lib/book-upload";
import {
  decideContributor,
  listContributorApplications,
  listReviewQueue,
  reviewSubmission,
} from "@/lib/studio.functions";
import { getBookLink } from "@/lib/library.functions";
import { ilikePattern } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/library")({
  head: () =>
    pageHead("Library admin — Narriva Read", "Upload and manage the Narriva Read book library."),
  component: AdminLibrary,
});

type Item = {
  key: string;
  file: File;
  title: string;
  author: string;
  state: "checking" | "invalid" | "duplicate" | "ready" | "uploading" | "done" | "failed";
  progress: number;
  message: string;
  format?: BookFormat;
  sha?: string;
};

const adminQuery = (uid: string) =>
  queryOptions({
    staleTime: 30_000,
    queryKey: ["is-admin", uid],
    queryFn: async () => {
      const { data } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
      return Boolean(data);
    },
  });

function titleFromName(name: string) {
  return (
    name
      .replace(/\.(pdf|epub)$/i, "")
      .replace(/[_]+/g, " ")
      .trim()
      .slice(0, 300) || "Untitled"
  );
}

function AdminLibrary() {
  const { user } = Route.useRouteContext();
  const { data: isAdmin, isLoading } = useQuery({
    ...adminQuery(user.id),
    staleTime: 30_000,
  });
  if (isLoading)
    return (
      <Shell>
        <p className="text-muted-foreground">Checking access…</p>
      </Shell>
    );
  if (!isAdmin)
    return (
      <Shell>
        <h1 className="text-2xl font-semibold">Admins only</h1>
        <p className="mt-2 text-muted-foreground">
          Your account does not have library admin access.
        </p>
      </Shell>
    );
  return (
    <Shell>
      <StoragePanel />
      <ReviewQueue />
      <ContributorRequests />
      <Uploader />
      <BookList />
      <section className="mt-8">
        <h2 className="mb-4 text-xl font-semibold">Pending review</h2>
        <AdminReviewQueue />
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-semibold">All approved / rejected books</h2>
        <AdminBooksPanel />
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex items-center justify-between">
          <Brand />
          <div className="flex gap-2">
            <Button variant="studioNav" asChild>
              <Link to="/admin">Dashboard</Link>
            </Button>
            <Button variant="studioNav" asChild>
              <Link to="/library">Library</Link>
            </Button>
            <Button variant="studioNav" asChild>
              <Link to="/studio">Studio</Link>
            </Button>
            <Button variant="studioNav" asChild>
              <Link to="/account">Account</Link>
            </Button>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}

const STORAGE_LIMIT_BYTES = 32.77 * 1024 ** 3; // free space on the cPanel host

function formatGb(bytes: number) {
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function StoragePanel() {
  const statsFn = useServerFn(storageStats);
  const { data, error, refetch, isFetching } = useQuery({
    staleTime: 30_000,
    queryKey: ["storage-stats"],
    queryFn: () => statsFn({}),
  });
  const used = data?.storedBytes ?? 0;
  const pct = Math.min(100, (used / STORAGE_LIMIT_BYTES) * 100);
  const remaining = Math.max(0, STORAGE_LIMIT_BYTES - used);
  const level = pct >= 95 ? "critical" : pct >= 80 ? "warning" : "ok";

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">Storage</h2>
          <p className="text-sm text-muted-foreground">
            Book files on your hosting, against the 32.77 GB of free space.
          </p>
        </div>
        <Button variant="studioNav" disabled={isFetching} onClick={() => void refetch()}>
          {isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {data && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-3xl font-semibold">
              {formatGb(used)}{" "}
              <span className="text-base font-normal text-muted-foreground">
                of 32.77 GB used ({pct.toFixed(1)}%)
              </span>
            </p>
            <p className="text-sm text-muted-foreground">
              {data.storedCount.toLocaleString()} books · {formatGb(remaining)} free
            </p>
          </div>
          <Progress
            value={pct}
            className={
              level === "critical"
                ? "[&>div]:bg-destructive"
                : level === "warning"
                  ? "[&>div]:bg-amber-500"
                  : ""
            }
          />
          {level === "critical" && (
            <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              Storage is almost full — under {formatGb(remaining)} left. Free up space or add more
              before uploading more books, or uploads will start failing.
            </p>
          )}
          {level === "warning" && (
            <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              Storage is over 80% full — {formatGb(remaining)} left. Plan for more space soon; at
              the current average book size that fits roughly{" "}
              {data.storedCount > 0
                ? Math.floor(remaining / (used / data.storedCount)).toLocaleString()
                : "—"}{" "}
              more books.
            </p>
          )}
          {level === "ok" && data.storedCount > 0 && (
            <p className="text-sm text-muted-foreground">
              At the current average book size ({formatGb(used / data.storedCount)}), the remaining
              space fits about {Math.floor(remaining / (used / data.storedCount)).toLocaleString()}{" "}
              more books.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Uploader() {
  const [items, setItems] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const qc = useQueryClient();
  const dupFn = useServerFn(checkDuplicates);
  const ticketFn = useServerFn(createUploadTicket);
  const completeFn = useServerFn(completeUpload);
  const failFn = useServerFn(markUploadFailed);
  const patch = (key: string, p: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...p } : i)));

  async function addFiles(files: FileList | null) {
    if (!files) return;
    const fresh: Item[] = Array.from(files)
      .slice(0, 500)
      .map((file) => ({
        key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
        file,
        title: titleFromName(file.name),
        author: "",
        state: "checking",
        progress: 0,
        message: "Checking file…",
      }));
    setItems((l) => [...l, ...fresh]);
    const seen = new Set(items.map((i) => i.sha).filter(Boolean));
    const checked: Item[] = [];
    for (const item of fresh) {
      const v = await validateBookFile(item.file);
      if ("error" in v) {
        patch(item.key, { state: "invalid", message: v.error });
        continue;
      }
      const sha = await hashFile(item.file, (f) =>
        patch(item.key, { progress: f * 100, message: "Fingerprinting…" }),
      );
      if (seen.has(sha)) {
        patch(item.key, {
          state: "duplicate",
          sha,
          message: "Same file is already in this batch.",
        });
        continue;
      }
      seen.add(sha);
      const ok = { ...item, format: v.format, sha };
      checked.push(ok);
      patch(item.key, { format: v.format, sha, progress: 0 });
    }
    if (checked.length) {
      const existing: { sha256: string; status: string; title: string }[] = await dupFn({
        data: { hashes: checked.map((c) => c.sha!) },
      }).catch(() => []);
      const map = new Map(existing.map((e) => [e.sha256, e]));
      for (const c of checked) {
        const hit = map.get(c.sha!);
        if (hit && (hit.status === "ready" || hit.status === "archived"))
          patch(c.key, { state: "duplicate", message: `Already in library as “${hit.title}”.` });
        else
          patch(c.key, {
            state: "ready",
            message: hit ? "Earlier upload unfinished — will resume." : "Ready to upload.",
          });
      }
    }
  }

  async function uploadOne(item: Item, signal: AbortSignal) {
    patch(item.key, { state: "uploading", progress: 0, message: "Preparing…" });
    let bookId: string | undefined;
    try {
      const t = await ticketFn({
        data: {
          title: item.title,
          author: item.author,
          description: "",
          language: "",
          isbn: "",
          tags: [],
          format: item.format!,
          fileSize: item.file.size,
          sha256: item.sha!,
          filename: item.file.name,
        },
      });
      if (t.duplicate) {
        patch(item.key, { state: "duplicate", message: `Already in library as “${t.title}”.` });
        return;
      }
      bookId = t.bookId;
      const receipt = await sendChunks(
        item.file,
        t,
        (f) => patch(item.key, { progress: f * 100, message: `Uploading ${Math.round(f * 100)}%` }),
        signal,
      );
      await completeFn({ data: { bookId, receipt } });
      patch(item.key, { state: "done", progress: 100, message: "Uploaded." });
    } catch (e) {
      if (bookId) await failFn({ data: { bookId } }).catch(() => undefined);
      patch(item.key, {
        state: "failed",
        message: e instanceof Error ? e.message : "Upload failed.",
      });
    }
  }

  async function startAll(onlyKey?: string) {
    setRunning(true);
    abort.current = new AbortController();
    const queue = items.filter(
      (i) => (onlyKey ? i.key === onlyKey : i.state === "ready" || i.state === "failed") && i.sha,
    );
    const workers = Array.from({ length: 2 }, async () => {
      while (queue.length && !abort.current!.signal.aborted)
        await uploadOne(queue.shift()!, abort.current!.signal);
    });
    await Promise.all(workers);
    setRunning(false);
    void qc.invalidateQueries({ queryKey: ["admin-books"] });
  }

  const pending = items.filter((i) => i.state === "ready" || i.state === "failed").length;
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h1 className="text-2xl font-semibold">Bulk upload</h1>
        <p className="text-sm text-muted-foreground">
          PDF or EPUB, up to 1 GB each. Files are checked, fingerprinted to catch duplicates, and
          resumed if interrupted.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="studioNav" asChild>
          <label className="cursor-pointer">
            Choose files
            <input
              type="file"
              multiple
              accept=".pdf,.epub,application/pdf,application/epub+zip"
              className="sr-only"
              disabled={running}
              onChange={(e) => {
                void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </Button>
        <Button
          variant="studio"
          disabled={running || pending === 0}
          onClick={() => void startAll()}
        >
          Upload {pending || ""}
        </Button>
        {running && (
          <Button variant="ghost" onClick={() => abort.current?.abort()}>
            Stop
          </Button>
        )}
        {!running && items.length > 0 && (
          <Button
            variant="ghost"
            onClick={() =>
              setItems((l) =>
                l.filter(
                  (i) => i.state !== "done" && i.state !== "duplicate" && i.state !== "invalid",
                ),
              )
            }
          >
            Clear finished
          </Button>
        )}
      </div>
      <ul className="space-y-3">
        {items.map((i) => (
          <li key={i.key} className="space-y-2 rounded-xl border border-border p-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Input
                aria-label="Title"
                value={i.title}
                disabled={i.state === "uploading" || i.state === "done"}
                onChange={(e) => patch(i.key, { title: e.target.value })}
              />
              <Input
                aria-label="Author"
                placeholder="Author"
                value={i.author}
                disabled={i.state === "uploading" || i.state === "done"}
                onChange={(e) => patch(i.key, { author: e.target.value })}
              />
              {i.state === "failed" && !running ? (
                <Button variant="studioNav" onClick={() => void startAll(i.key)}>
                  Retry
                </Button>
              ) : (
                <span className="self-center text-xs text-muted-foreground">
                  {(i.file.size / 1048576).toFixed(1)} MB
                </span>
              )}
            </div>
            <Progress value={i.progress} />
            <p
              className={`text-xs ${i.state === "failed" || i.state === "invalid" ? "text-destructive" : "text-muted-foreground"}`}
            >
              {i.file.name} — {i.message}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

type BookRow = {
  id: string;
  title: string;
  author: string;
  format: string;
  kind: string;
  review_status: string;
  file_size: number;
  status: string;
  description: string;
  language: string;
  isbn: string;
  tags: string[];
};

function BookList() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<BookRow | null>(null);
  const qc = useQueryClient();
  const save = useServerFn(updateBook);
  const { data, error } = useQuery({
    staleTime: 30_000,
    queryKey: ["admin-books", search, page],
    queryFn: async () => {
      let q = supabase
        .from("books")
        .select(
          "id,title,author,format,kind,review_status,file_size,status,description,language,isbn,tags",
          { count: "exact" },
        )
        .order("created_at", { ascending: false })
        .range(page * 50, page * 50 + 49);
      if (search.trim()) q = q.ilike("title", ilikePattern(search.trim()));
      const { data, error, count } = await q;
      if (error) throw error;
      return { rows: data as BookRow[], count: count ?? 0 };
    },
  });

  async function run(p: {
    bookId: string;
    title: string;
    author: string;
    description: string;
    language: string;
    isbn: string;
    tags: string[];
    archived?: boolean;
  }) {
    await save({ data: p });
    setEditing(null);
    await qc.invalidateQueries({ queryKey: ["admin-books"] });
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Books {data ? `(${data.count})` : ""}</h2>
        <Input
          className="max-w-xs"
          placeholder="Search titles"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </div>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      <ul className="divide-y divide-border">
        {data?.rows.map((b) => (
          <li key={b.id} className="py-3">
            {editing?.id === b.id ? (
              <form
                className="grid gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run({
                    bookId: b.id,
                    title: editing.title,
                    author: editing.author,
                    description: editing.description,
                    language: editing.language,
                    isbn: editing.isbn,
                    tags: editing.tags,
                  });
                }}
              >
                <Input
                  aria-label="Title"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
                <Input
                  aria-label="Author"
                  placeholder="Author"
                  value={editing.author}
                  onChange={(e) => setEditing({ ...editing, author: e.target.value })}
                />
                <Input
                  aria-label="Description"
                  placeholder="Description"
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    aria-label="Language"
                    placeholder="Language"
                    value={editing.language}
                    onChange={(e) => setEditing({ ...editing, language: e.target.value })}
                  />
                  <Input
                    aria-label="ISBN"
                    placeholder="ISBN"
                    value={editing.isbn}
                    onChange={(e) => setEditing({ ...editing, isbn: e.target.value })}
                  />
                  <Input
                    aria-label="Tags"
                    placeholder="Tags, comma separated"
                    value={editing.tags.join(", ")}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        tags: e.target.value
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </div>
                <div className="flex gap-2">
                  <Button variant="studio">Save</Button>
                  <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{b.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {b.author || "Unknown author"} ·{" "}
                    {b.kind === "audiobook" ? "Audiobook" : b.format.toUpperCase()} ·{" "}
                    {(b.file_size / 1048576).toFixed(1)} MB · {b.status}
                    {b.review_status !== "approved" ? ` · ${b.review_status}` : ""}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(b)}>
                    Edit
                  </Button>
                  {(b.status === "ready" || b.status === "archived") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void run({
                          bookId: b.id,
                          title: b.title,
                          author: b.author,
                          description: b.description,
                          language: b.language,
                          isbn: b.isbn,
                          tags: b.tags,
                          archived: b.status === "ready",
                        })
                      }
                    >
                      {b.status === "ready" ? "Hide" : "Restore"}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {data && data.count > 50 && (
        <div className="flex gap-2">
          <Button variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            variant="ghost"
            disabled={(page + 1) * 50 >= data.count}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </section>
  );
}

function ReviewQueue() {
  const listFn = useServerFn(listReviewQueue);
  const reviewFn = useServerFn(reviewSubmission);
  const linkFn = useServerFn(getBookLink);
  const qc = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const { data, error } = useQuery({
    staleTime: 30_000,
    queryKey: ["review-queue"],
    queryFn: () => listFn({}),
  });
  async function decide(bookId: string, approve: boolean) {
    setMsg("");
    try {
      await reviewFn({ data: { bookId, approve, note: notes[bookId] ?? "" } });
      await qc.invalidateQueries({ queryKey: ["review-queue"] });
      await qc.invalidateQueries({ queryKey: ["admin-books"] });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save the decision.");
    }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="text-xl font-semibold">
          Waiting for review {data ? `(${data.length})` : ""}
        </h2>
        <p className="text-sm text-muted-foreground">
          Contributor submissions. Each one was confirmed by the uploader as their own work or
          licensed for distribution.
        </p>
      </div>
      {(error || msg) && (
        <p role="alert" className="text-sm text-destructive">
          {error?.message ?? msg}
        </p>
      )}
      <ul className="space-y-3">
        {data?.map((b) => (
          <li key={b.id} className="space-y-2 rounded-xl border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{b.title}</p>
                <p className="text-xs text-muted-foreground">
                  {b.author || "Unknown author"} ·{" "}
                  {b.kind === "audiobook" ? "Audiobook" : b.format.toUpperCase()}
                  {b.category ? ` · ${b.category}` : ""} · {(b.file_size / 1048576).toFixed(1)} MB ·
                  by {b.uploader}
                  {b.submitted_at ? ` · ${new Date(b.submitted_at).toLocaleDateString()}` : ""}
                </p>
              </div>
              {b.kind === "audiobook" ? (
                <Button variant="studioNav" size="sm" asChild>
                  <Link to="/listen/$bookId" params={{ bookId: b.id }} preload="intent">
                    Listen
                  </Link>
                </Button>
              ) : (
                <Button
                  variant="studioNav"
                  size="sm"
                  onClick={async () => {
                    try {
                      const { url } = await linkFn({ data: { bookId: b.id, download: false } });
                      window.open(url, "_blank", "noopener");
                    } catch (e) {
                      setMsg(e instanceof Error ? e.message : "Could not open.");
                    }
                  }}
                >
                  Open
                </Button>
              )}
            </div>
            {b.description && <p className="text-sm text-muted-foreground">{b.description}</p>}
            <Input
              aria-label="Note to contributor"
              placeholder="Note to the contributor (required to request changes)"
              value={notes[b.id] ?? ""}
              onChange={(e) => setNotes({ ...notes, [b.id]: e.target.value })}
            />
            <div className="flex gap-2">
              <Button variant="studio" size="sm" onClick={() => void decide(b.id, true)}>
                Approve and publish
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!(notes[b.id] ?? "").trim()}
                onClick={() => void decide(b.id, false)}
              >
                Request changes
              </Button>
            </div>
          </li>
        ))}
        {data?.length === 0 && (
          <li className="text-sm text-muted-foreground">Nothing waiting for review.</li>
        )}
      </ul>
    </section>
  );
}

function ContributorRequests() {
  const listFn = useServerFn(listContributorApplications);
  const decideFn = useServerFn(decideContributor);
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const { data, error } = useQuery({
    staleTime: 30_000,
    queryKey: ["contributor-requests"],
    queryFn: () => listFn({}),
  });
  if (data && data.length === 0 && !error) return null;
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-xl font-semibold">
        Contributor requests {data ? `(${data.length})` : ""}
      </h2>
      {(error || msg) && (
        <p role="alert" className="text-sm text-destructive">
          {error?.message ?? msg}
        </p>
      )}
      <ul className="divide-y divide-border">
        {data?.map((a) => (
          <li key={a.userId} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="min-w-0">
              <p className="font-medium">{a.name || a.email}</p>
              <p className="text-xs text-muted-foreground">
                {a.email} · {new Date(a.createdAt).toLocaleDateString()}
              </p>
              {a.message && <p className="mt-1 text-sm">{a.message}</p>}
            </div>
            <div className="flex gap-1">
              {[true, false].map((approve) => (
                <Button
                  key={String(approve)}
                  variant={approve ? "studio" : "ghost"}
                  size="sm"
                  onClick={async () => {
                    setMsg("");
                    try {
                      await decideFn({ data: { userId: a.userId, approve } });
                      await qc.invalidateQueries({ queryKey: ["contributor-requests"] });
                    } catch (e) {
                      setMsg(e instanceof Error ? e.message : "Could not save.");
                    }
                  }}
                >
                  {approve ? "Approve" : "Decline"}
                </Button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
