import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, BookOpen, Headphones } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  StudioShell,
  ReviewBadge,
  MetaFields,
  metaPayload,
  type Meta,
} from "@/components/studio-shell";
import { pageHead } from "@/lib/page-head";
import { uploadCover, useCoverUrls, useRoles } from "@/lib/covers";
import {
  canEditSubmission,
  canSubmitForReview,
  formatClock,
  type ReviewStatus,
} from "@/lib/library-rules";
import { getBookLink } from "@/lib/library.functions";
import {
  completeChapter,
  createChapterTicket,
  markChapterFailed,
  submitForReview,
  updateChapter,
  updateSubmission,
} from "@/lib/studio.functions";
import { audioDuration, hashFile, sendChunks, validateAudioFile } from "@/lib/book-upload";

export const Route = createFileRoute("/_authenticated/studio_/$bookId")({
  head: () =>
    pageHead(
      "Edit submission — Narriva Read",
      "Edit book details, upload audiobook chapters, and submit your work for review.",
    ),
  component: Editor,
});

function Editor() {
  const { user } = Route.useRouteContext();
  const { bookId } = Route.useParams();
  const roles = useRoles(user.id);
  const qc = useQueryClient();
  const book = useQuery({
    staleTime: 30_000,
    queryKey: ["submission", bookId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("*")
        .eq("id", bookId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["submission", bookId] }),
      qc.invalidateQueries({ queryKey: ["chapters", bookId] }),
      qc.invalidateQueries({ queryKey: ["my-submissions"] }),
    ]);

  if (book.isLoading || roles.isLoading)
    return (
      <StudioShell>
        <p className="text-muted-foreground">Loading…</p>
      </StudioShell>
    );
  const b = book.data;
  if (!b)
    return (
      <StudioShell>
        <h1 className="text-2xl font-semibold">Not found</h1>
        <p className="text-muted-foreground">This submission does not exist or is not yours.</p>
        <Button variant="link" asChild>
          <Link to="/studio">Back to studio</Link>
        </Button>
      </StudioShell>
    );
  const isAdmin = Boolean(roles.data?.admin);
  const editable = canEditSubmission(b.review_status as ReviewStatus, isAdmin);

  return (
    <StudioShell>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="link" className="px-0" asChild>
          <Link to="/studio">← Studio</Link>
        </Button>
        <ReviewBadge review={b.review_status} status={b.status} />
        <span className="text-sm text-muted-foreground">
          {b.kind === "audiobook" ? "Audiobook" : b.format.toUpperCase()}
        </span>
      </div>
      {b.review_status === "pending" && (
        <p className="rounded-xl border border-border bg-card p-3 text-sm">
          Waiting for an administrator to review. You can't make changes while it's in review.
        </p>
      )}
      {b.review_status === "rejected" && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          Changes requested: {b.review_note || "see the administrator’s note."} Edit and submit
          again.
        </p>
      )}
      {b.review_status === "approved" && !isAdmin && (
        <p className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
          Published — readers can find this in the library. Contact an administrator for changes.
        </p>
      )}
      <Details book={b} userId={user.id} editable={editable} onSaved={refresh} />
      {b.kind === "audiobook" && <Chapters bookId={b.id} editable={editable} onChange={refresh} />}
      <Preview book={b} />
      {!isAdmin && editable && <Submit book={b} onDone={refresh} />}
    </StudioShell>
  );
}

type Book = {
  id: string;
  title: string;
  author: string;
  category: string;
  language: string;
  description: string;
  isbn: string;
  tags: string[];
  cover_url: string;
  status: string;
  review_status: string;
  kind: string;
  format: string;
  uploaded_by: string;
};

function Details({
  book,
  userId,
  editable,
  onSaved,
}: {
  book: Book;
  userId: string;
  editable: boolean;
  onSaved: () => Promise<unknown>;
}) {
  const [meta, setMeta] = useState<Meta>({
    title: book.title,
    author: book.author,
    category: book.category,
    language: book.language,
    description: book.description,
  });
  const [cover, setCover] = useState(book.cover_url);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const save = useServerFn(updateSubmission);
  const covers = useCoverUrls([cover]);
  useEffect(() => {
    setCover(book.cover_url);
  }, [book.cover_url]);

  async function persist(nextCover = cover) {
    setBusy(true);
    setMsg("");
    try {
      await save({
        data: {
          bookId: book.id,
          ...metaPayload(meta, { coverUrl: nextCover, isbn: book.isbn, tags: book.tags }),
        },
      });
      await onSaved();
      setMsg("Saved.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save.");
    }
    setBusy(false);
  }
  async function pickCover(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMsg("Uploading cover…");
    try {
      const path = await uploadCover(userId, book.id, file);
      setCover(path);
      setBusy(false);
      await persist(path);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not upload the cover.");
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void persist();
      }}
    >
      <h1 className="text-2xl font-semibold">Book details</h1>
      <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
        <div className="space-y-2">
          {covers.get(cover) ? (
            <img
              src={covers.get(cover)}
              alt="Book cover"
              loading="lazy"
              className="aspect-[2/3] w-full rounded-lg object-cover"
            />
          ) : (
            <div className="flex aspect-[2/3] w-full items-center justify-center rounded-lg bg-secondary text-muted-foreground">
              {book.kind === "audiobook" ? <Headphones /> : <BookOpen />}
            </div>
          )}
          {editable && (
            <Button type="button" variant="studioNav" size="sm" className="w-full" asChild>
              <label className="cursor-pointer">
                Cover image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={busy}
                  onChange={(e) => {
                    void pickCover(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </Button>
          )}
        </div>
        <MetaFields value={meta} onChange={setMeta} disabled={!editable || busy} />
      </div>
      {msg && (
        <p role="status" className="text-sm text-muted-foreground">
          {msg}
        </p>
      )}
      {editable && (
        <Button variant="studio" disabled={busy || !meta.title.trim()}>
          {book.review_status === "approved" ? "Save changes" : "Save draft"}
        </Button>
      )}
    </form>
  );
}

type Upload = {
  key: string;
  file: File;
  title: string;
  state: "waiting" | "uploading" | "done" | "failed" | "invalid" | "duplicate";
  progress: number;
  message: string;
};

function Chapters({
  bookId,
  editable,
  onChange,
}: {
  bookId: string;
  editable: boolean;
  onChange: () => Promise<unknown>;
}) {
  const chapters = useQuery({
    staleTime: 30_000,
    queryKey: ["chapters", bookId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_chapters")
        .select("id,title,position,status,duration_seconds,file_size,format")
        .eq("book_id", bookId)
        .order("position")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState("");
  const ticketFn = useServerFn(createChapterTicket),
    completeFn = useServerFn(completeChapter),
    failFn = useServerFn(markChapterFailed),
    editFn = useServerFn(updateChapter);
  const patch = (key: string, p: Partial<Upload>) =>
    setUploads((l) => l.map((u) => (u.key === key ? { ...u, ...p } : u)));

  function add(files: FileList | null) {
    if (!files) return;
    const sorted = Array.from(files).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
    setUploads((l) => [
      ...l,
      ...sorted.slice(0, 300).map((file) => ({
        key: `${file.name}-${file.size}-${Math.random()}`,
        file,
        title:
          file.name
            .replace(/\.(mp3|m4a)$/i, "")
            .replace(/_+/g, " ")
            .slice(0, 300) || "Chapter",
        state: "waiting" as const,
        progress: 0,
        message: "Waiting",
      })),
    ]);
  }

  async function uploadOne(u: Upload, seen: Set<string>) {
    patch(u.key, { state: "uploading", progress: 0, message: "Checking file…" });
    let chapterId: string | undefined;
    try {
      const v = await validateAudioFile(u.file);
      if ("error" in v) return patch(u.key, { state: "invalid", message: v.error });
      const sha = await hashFile(u.file, (f) =>
        patch(u.key, { progress: f * 100, message: "Fingerprinting…" }),
      );
      if (seen.has(sha))
        return patch(u.key, { state: "duplicate", message: "Same file is already in this batch." });
      seen.add(sha);
      const duration = await audioDuration(u.file);
      const t = await ticketFn({
        data: { bookId, title: u.title, format: v.format, fileSize: u.file.size, sha256: sha },
      });
      if (t.duplicate)
        return patch(u.key, { state: "duplicate", message: `Already uploaded as “${t.title}”.` });
      chapterId = t.chapterId;
      const receipt = await sendChunks(
        u.file,
        t,
        (f) => patch(u.key, { progress: f * 100, message: `Uploading ${Math.round(f * 100)}%` }),
        new AbortController().signal,
      );
      await completeFn({ data: { chapterId, receipt, duration } });
      patch(u.key, { state: "done", progress: 100, message: "Uploaded." });
    } catch (e) {
      if (chapterId) await failFn({ data: { chapterId } }).catch(() => undefined);
      patch(u.key, { state: "failed", message: e instanceof Error ? e.message : "Upload failed." });
    }
  }

  async function start(only?: string) {
    setRunning(true);
    const seen = new Set<string>();
    // One at a time so chapters keep the order they were chosen in.
    for (const u of uploads.filter((x) =>
      only ? x.key === only : x.state === "waiting" || x.state === "failed",
    ))
      await uploadOne(u, seen);
    setRunning(false);
    await onChange();
  }

  async function edit(chapterId: string, p: { title?: string; move?: "up" | "down" }) {
    setMsg("");
    try {
      await editFn({ data: { chapterId, ...p } });
      await onChange();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not update the chapter.");
    }
  }

  const pending = uploads.filter((u) => u.state === "waiting" || u.state === "failed").length;
  const list = chapters.data ?? [];
  const total = list.reduce((n, c) => n + Number(c.duration_seconds), 0);
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="text-xl font-semibold">Chapters</h2>
        <p className="text-sm text-muted-foreground">
          {list.length} chapter{list.length === 1 ? "" : "s"} · {formatClock(total)} total. MP3 or
          M4A, up to 1 GB each; files are sorted by name.
        </p>
      </div>
      {msg && (
        <p role="alert" className="text-sm text-destructive">
          {msg}
        </p>
      )}
      <ol className="divide-y divide-border rounded-xl border border-border">
        {list.map((c, i) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2 p-3">
            <span className="w-6 text-sm text-muted-foreground">{i + 1}</span>
            {editable ? (
              <Input
                aria-label={`Chapter ${i + 1} title`}
                defaultValue={c.title}
                className="min-w-0 flex-1"
                onBlur={(e) => {
                  const t = e.target.value.trim();
                  if (t && t !== c.title) void edit(c.id, { title: t });
                }}
              />
            ) : (
              <span className="flex-1">{c.title}</span>
            )}
            <span className="text-xs text-muted-foreground">
              {formatClock(Number(c.duration_seconds))} ·{" "}
              {c.status === "ready"
                ? c.format.toUpperCase()
                : c.status === "failed"
                  ? "Upload failed"
                  : "Uploading"}
            </span>
            {editable && (
              <span className="flex">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Move up"
                  disabled={i === 0}
                  onClick={() => void edit(c.id, { move: "up" })}
                >
                  <ArrowUp className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Move down"
                  disabled={i === list.length - 1}
                  onClick={() => void edit(c.id, { move: "down" })}
                >
                  <ArrowDown className="size-4" />
                </Button>
              </span>
            )}
          </li>
        ))}
        {list.length === 0 && (
          <li className="p-3 text-sm text-muted-foreground">No chapters yet.</li>
        )}
      </ol>
      {list.some((c) => c.status !== "ready") && (
        <p className="text-xs text-muted-foreground">
          Unfinished chapters resume when you choose the same file again.
        </p>
      )}
      {editable && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="studioNav" asChild>
              <label className="cursor-pointer">
                Add chapter files
                <input
                  type="file"
                  multiple
                  accept=".mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a"
                  className="sr-only"
                  disabled={running}
                  onChange={(e) => {
                    add(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            </Button>
            <Button
              type="button"
              variant="studio"
              disabled={running || pending === 0}
              onClick={() => void start()}
            >
              Upload {pending || ""}
            </Button>
            {!running && uploads.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  setUploads((l) => l.filter((u) => u.state === "waiting" || u.state === "failed"))
                }
              >
                Clear finished
              </Button>
            )}
          </div>
          <ul className="space-y-3">
            {uploads.map((u) => (
              <li key={u.key} className="space-y-2 rounded-xl border border-border p-3">
                <div className="flex gap-2">
                  <Input
                    aria-label="Chapter title"
                    value={u.title}
                    disabled={u.state !== "waiting" && u.state !== "failed"}
                    onChange={(e) => patch(u.key, { title: e.target.value })}
                  />
                  {u.state === "failed" && !running && (
                    <Button type="button" variant="studioNav" onClick={() => void start(u.key)}>
                      Retry
                    </Button>
                  )}
                </div>
                <Progress value={u.progress} />
                <p
                  className={`text-xs ${u.state === "failed" || u.state === "invalid" ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {u.file.name} · {(u.file.size / 1048576).toFixed(1)} MB — {u.message}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Preview({ book }: { book: Book }) {
  const link = useServerFn(getBookLink);
  const [msg, setMsg] = useState("");
  if (book.status !== "ready") return null;
  return (
    <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-5">
      <p className="flex-1 text-sm text-muted-foreground">Check how readers will experience it.</p>
      {book.kind === "audiobook" ? (
        <Button variant="studioNav" asChild>
          <Link to="/listen/$bookId" params={{ bookId: book.id }} preload="intent">
            Preview in player
          </Link>
        </Button>
      ) : (
        <Button
          variant="studioNav"
          onClick={async () => {
            setMsg("");
            try {
              const { url } = await link({ data: { bookId: book.id, download: false } });
              window.open(url, "_blank", "noopener");
            } catch (e) {
              setMsg(e instanceof Error ? e.message : "Could not open.");
            }
          }}
        >
          Open book
        </Button>
      )}
      {msg && (
        <p role="alert" className="w-full text-sm text-destructive">
          {msg}
        </p>
      )}
    </section>
  );
}

function Submit({ book, onDone }: { book: Book; onDone: () => Promise<unknown> }) {
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const submit = useServerFn(submitForReview);
  const ready = canSubmitForReview(
    { review_status: book.review_status as ReviewStatus, status: book.status },
    rights,
  );
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-xl font-semibold">Submit for review</h2>
      {book.status !== "ready" && (
        <p className="text-sm text-muted-foreground">
          Finish uploading {book.kind === "audiobook" ? "every chapter" : "the book file"} before
          submitting.
        </p>
      )}
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1 accent-primary"
          checked={rights}
          onChange={(e) => setRights(e.target.checked)}
        />
        <span>
          I confirm I own the copyright to this content or have the rights holder’s permission to
          distribute it on Narriva Read, and that it does not infringe anyone else’s rights.
        </span>
      </label>
      {msg && (
        <p role="alert" className="text-sm text-destructive">
          {msg}
        </p>
      )}
      <Button
        variant="studio"
        disabled={!ready || busy}
        onClick={async () => {
          setBusy(true);
          setMsg("");
          try {
            await submit({ data: { bookId: book.id, rightsConfirmed: true } });
            await onDone();
          } catch (e) {
            setMsg(e instanceof Error ? e.message : "Could not submit.");
          }
          setBusy(false);
        }}
      >
        {busy ? "Submitting…" : "Submit for review"}
      </Button>
    </section>
  );
}
