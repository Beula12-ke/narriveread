import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { BookOpen, Headphones } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  StudioShell,
  ReviewBadge,
  MetaFields,
  metaPayload,
  emptyMeta,
  type Meta,
} from "@/components/studio-shell";
import { pageHead } from "@/lib/page-head";
import { useCoverUrls, useRoles } from "@/lib/covers";
import {
  checkDuplicates,
  completeUpload,
  createUploadTicket,
  markUploadFailed,
} from "@/lib/library.functions";
import { createAudiobook } from "@/lib/studio.functions";
import { myContributorStatus } from "@/lib/contributor.functions";
import { hashFile, sendChunks, validateBookFile } from "@/lib/book-upload";
import { MySubmissions } from "@/components/my-submissions";

export const Route = createFileRoute("/_authenticated/studio")({
  head: () =>
    pageHead(
      "Contributor studio — Narriva Read",
      "Upload books and audiobooks, save drafts, and submit them for review on Narriva Read.",
    ),
  component: Studio,
});

function Studio() {
  const { user } = Route.useRouteContext();
  const roles = useRoles(user.id);
  const [mode, setMode] = useState<"none" | "ebook" | "audiobook">("none");
  const subs = useQuery({
    staleTime: 30_000,
    enabled: Boolean(roles.data?.admin || roles.data?.contributor),
    queryKey: ["my-submissions", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id,title,author,kind,format,status,review_status,review_note,cover_url,updated_at")
        .eq("uploaded_by", user.id)
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const covers = useCoverUrls(subs.data?.map((b) => b.cover_url) ?? []);

  const { data: contrib } = useQuery({
    queryKey: ["my-contributor-status"],
    staleTime: 60_000,
    queryFn: () => myContributorStatus(),
  });

  if (roles.isLoading)
    return (
      <StudioShell>
        <p className="text-muted-foreground">Checking access…</p>
      </StudioShell>
    );
  if (!roles.data?.admin && !roles.data?.contributor)
    return (
      <StudioShell>
        <h1 className="text-3xl font-semibold">Contributor studio</h1>
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="font-medium">Contributors only</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Authors and publishers can upload books and audiobooks once an administrator approves
            them. Apply from your account page.
          </p>
          <Button variant="studio" className="mt-3" asChild>
            <Link to="/profile">Apply to contribute</Link>
          </Button>
        </div>
      </StudioShell>
    );

  return (
    <StudioShell>
      <div>
        <h1 className="text-3xl font-semibold">Contributor studio</h1>
        <p className="text-sm text-muted-foreground">
          {roles.data.admin
            ? "As an admin, what you upload here is published straight away."
            : "Upload, save drafts, then submit for review. Readers see your book once an administrator approves it."}
        </p>
      </div>
      {contrib && !contrib.isContributor && contrib.application?.status === "pending" && (
        <div className="mb-4 rounded-lg border bg-yellow-50 p-4 text-sm text-yellow-900 dark:bg-yellow-950/30 dark:text-yellow-200">
          Your contributor application is pending admin review. You can prepare uploads but
          submissions won't be visible until approved.
        </div>
      )}
      {contrib && contrib.application?.status === "rejected" && (
        <div className="mb-4 rounded-lg border border-destructive/50 p-4 text-sm">
          Your contributor application was not approved.{" "}
          <Link to="/account" className="underline">
            Apply again from your account page
          </Link>
          .
        </div>
      )}
      <section className="mb-10">
        <h2 className="mb-4 text-xl font-semibold">My submissions</h2>
        <MySubmissions />
      </section>
      <div className="flex flex-wrap gap-2">
        <Button
          variant={mode === "ebook" ? "studio" : "studioNav"}
          onClick={() => setMode(mode === "ebook" ? "none" : "ebook")}
        >
          <BookOpen className="size-4" />
          New ebook
        </Button>
        <Button
          variant={mode === "audiobook" ? "studio" : "studioNav"}
          onClick={() => setMode(mode === "audiobook" ? "none" : "audiobook")}
        >
          <Headphones className="size-4" />
          New audiobook
        </Button>
      </div>
      {mode === "ebook" && <NewEbook />}
      {mode === "audiobook" && <NewAudiobook />}
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Your uploads</h2>
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {subs.data?.map((b) => (
            <li key={b.id}>
              <Link
                to="/studio/$bookId"
                params={{ bookId: b.id }}
                className="flex items-center gap-3 p-4 hover:bg-secondary/40"
              >
                {covers.get(b.cover_url) ? (
                  <img
                    src={covers.get(b.cover_url)}
                    alt=""
                    loading="lazy"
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
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{b.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {b.author || "Unknown author"} ·{" "}
                    {b.kind === "audiobook" ? "Audiobook" : b.format.toUpperCase()}
                  </p>
                  {b.review_status === "rejected" && b.review_note && (
                    <p className="mt-1 text-xs text-destructive">{b.review_note}</p>
                  )}
                </div>
                <ReviewBadge review={b.review_status} status={b.status} />
              </Link>
            </li>
          ))}
          {subs.data?.length === 0 && (
            <li className="p-4 text-sm text-muted-foreground">
              Nothing uploaded yet — start a new ebook or audiobook above.
            </li>
          )}
        </ul>
      </section>
    </StudioShell>
  );
}

function NewEbook() {
  const [meta, setMeta] = useState<Meta>(emptyMeta);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const dupFn = useServerFn(checkDuplicates),
    ticketFn = useServerFn(createUploadTicket),
    completeFn = useServerFn(completeUpload),
    failFn = useServerFn(markUploadFailed);

  async function upload(e: FormEvent) {
    e.preventDefault();
    if (!file) return setMsg("Choose a PDF or EPUB file.");
    setState("busy");
    setMsg("Checking file…");
    setProgress(0);
    let bookId: string | undefined;
    try {
      const v = await validateBookFile(file);
      if ("error" in v) throw new Error(v.error);
      const sha = await hashFile(file, (f) => {
        setProgress(f * 100);
        setMsg("Fingerprinting…");
      });
      const [hit] = await dupFn({ data: { hashes: [sha] } });
      if (hit && (hit.status === "ready" || hit.status === "archived"))
        throw new Error(`This file is already uploaded as “${hit.title}”.`);
      const t = await ticketFn({
        data: {
          ...metaPayload(meta),
          format: v.format,
          fileSize: file.size,
          sha256: sha,
          filename: file.name,
        },
      });
      if (t.duplicate) throw new Error(`This file is already uploaded as “${t.title}”.`);
      bookId = t.bookId;
      const receipt = await sendChunks(
        file,
        t,
        (f) => {
          setProgress(f * 100);
          setMsg(`Uploading ${Math.round(f * 100)}%`);
        },
        new AbortController().signal,
      );
      await completeFn({ data: { bookId, receipt } });
      await qc.invalidateQueries({ queryKey: ["my-submissions"] });
      toast.success("Book uploaded and saved as a draft.");
      await navigate({ to: "/studio/$bookId", params: { bookId } });
    } catch (err) {
      if (bookId) await failFn({ data: { bookId } }).catch(() => undefined);
      setState("failed");
      setMsg(err instanceof Error ? err.message : "Upload failed.");
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  return (
    <form onSubmit={upload} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="text-xl font-semibold">New ebook</h2>
        <p className="text-sm text-muted-foreground">
          PDF or EPUB, up to 1 GB. If an upload is interrupted, choose the same file again to
          resume.
        </p>
      </div>
      <label className="grid gap-1 text-sm">
        Book file
        <Input
          type="file"
          accept=".pdf,.epub,application/pdf,application/epub+zip"
          disabled={state === "busy"}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            if (f && !meta.title)
              setMeta({
                ...meta,
                title: f.name
                  .replace(/\.(pdf|epub)$/i, "")
                  .replace(/_+/g, " ")
                  .slice(0, 300),
              });
          }}
        />
      </label>
      <MetaFields value={meta} onChange={setMeta} disabled={state === "busy"} />
      {state !== "idle" && <Progress value={progress} />}
      {msg && (
        <p
          role="status"
          className={`text-sm ${state === "failed" ? "text-destructive" : "text-muted-foreground"}`}
        >
          {msg}
        </p>
      )}
      <Button variant="studio" disabled={state === "busy" || !file || !meta.title.trim()}>
        {state === "failed" ? "Retry upload" : "Upload and save draft"}
      </Button>
    </form>
  );
}

function NewAudiobook() {
  const [meta, setMeta] = useState<Meta>(emptyMeta);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const create = useServerFn(createAudiobook);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { bookId } = await create({ data: metaPayload(meta) });
      toast.success("Audiobook draft created.");
      await navigate({ to: "/studio/$bookId", params: { bookId } });
    } catch (err) {
      setBusy(false);
      toast.error(err instanceof Error ? err.message : "Could not create the audiobook.");
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="text-xl font-semibold">New audiobook</h2>
        <p className="text-sm text-muted-foreground">
          Add the details first; you'll upload the chapters (MP3 or M4A) on the next screen.
        </p>
      </div>
      <MetaFields value={meta} onChange={setMeta} disabled={busy} />
      <Button variant="studio" disabled={busy || !meta.title.trim()}>
        {busy ? "Creating…" : "Save draft and add chapters"}
      </Button>
    </form>
  );
}
