import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { BookOpen, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { StudioShell } from "@/components/studio-shell";
import { pageHead } from "@/lib/page-head";
import { getBookLink } from "@/lib/library.functions";

export const Route = createFileRoute("/_authenticated/read/$bookId")({
  head: () => pageHead("Read — Narriva Read", "Read an ebook in Narriva Read."),
  component: EbookReader,
});

const ESTIMATED_MINUTES = 120;

type BookRow = {
  id: string;
  title: string;
  author: string;
  format: string;
  kind: string;
  status: string;
};

type ProgressRow = {
  page: number;
  total_pages: number;
  percent: number;
} | null;

function EbookReader() {
  const { user } = Route.useRouteContext();
  const { bookId } = Route.useParams();
  const getLink = useServerFn(getBookLink);
  const queryClient = useQueryClient();
  const [baselinePercent, setBaselinePercent] = useState<number | null>(null);

  const bookQuery = useQuery({
    queryKey: ["book-reader", bookId],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id,title,author,format,kind,status")
        .eq("id", bookId)
        .maybeSingle();
      if (error) throw error;
      return data as BookRow | null;
    },
  });

  const linkQuery = useQuery({
    queryKey: ["book-read-link", bookId],
    staleTime: 0,
    enabled: Boolean(
      bookQuery.data && bookQuery.data.kind === "ebook" && bookQuery.data.status === "ready",
    ),
    queryFn: async () => {
      return getLink({ data: { bookId, download: false } });
    },
  });

  const progressQuery = useQuery({
    queryKey: ["reading-progress", bookId, user.id],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reading_progress")
        .select("page,total_pages,percent")
        .eq("user_id", user.id)
        .eq("book_id", bookId)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as ProgressRow;
    },
  });

  const progressRows = progressQuery.data;
  const progressLoading = progressQuery.isLoading;
  const refetchProgress = progressQuery.refetch;

  useEffect(() => {
    if (
      !bookQuery.data ||
      bookQuery.data.kind !== "ebook" ||
      bookQuery.data.status !== "ready" ||
      progressLoading
    )
      return;
    let cancelled = false;
    void (async () => {
      const existing = progressRows;
      if (existing && Number(existing.percent) > 0) {
        if (!cancelled) setBaselinePercent(Number(existing.percent));
        return;
      }
      const { error } = await supabase.from("reading_progress").upsert({
        user_id: user.id,
        book_id: bookId,
        page: 1,
        total_pages: 0,
        percent: 1,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        if (!cancelled) setBaselinePercent(0);
        return;
      }
      if (!cancelled) {
        setBaselinePercent(1);
        void refetchProgress();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    bookId,
    bookQuery.data,
    linkQuery.data,
    progressRows,
    progressLoading,
    refetchProgress,
    user.id,
  ]);

  const save = useCallback(
    async (percent: number) => {
      const { error } = await supabase.from("reading_progress").upsert({
        user_id: user.id,
        book_id: bookId,
        page: 0,
        total_pages: 0,
        percent: Math.round(percent * 100) / 100,
        updated_at: new Date().toISOString(),
      });
      if (error) toast.error("Could not save your reading position.");
    },
    [bookId, user.id],
  );

  useEffect(() => {
    if (baselinePercent === null || !linkQuery.data) return;
    const startedAt = Date.now();
    const currentPercent = () => {
      const elapsedMinutes = (Date.now() - startedAt) / 60_000;
      return Math.min(
        95,
        Math.round(((baselinePercent + (elapsedMinutes / ESTIMATED_MINUTES) * 100) * 100) / 100),
      );
    };
    const interval = window.setInterval(() => void save(currentPercent()), 30_000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void save(currentPercent());
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      void save(currentPercent());
    };
  }, [baselinePercent, linkQuery.data, save]);

  if (bookQuery.isLoading) {
    return (
      <StudioShell>
        <p className="text-muted-foreground">Loading book…</p>
      </StudioShell>
    );
  }

  const book = bookQuery.data;
  if (!book) {
    return (
      <StudioShell>
        <h1 className="text-2xl font-semibold">Book not found</h1>
        <Button variant="link" asChild className="mt-4">
          <Link to="/library">Back to library</Link>
        </Button>
      </StudioShell>
    );
  }

  if (book.kind !== "ebook") {
    return (
      <StudioShell>
        <h1 className="text-2xl font-semibold">This isn’t an ebook</h1>
        <p className="text-muted-foreground">Open this title in the audiobook player instead.</p>
        <Button variant="link" asChild className="mt-4">
          <Link to="/library">Back to library</Link>
        </Button>
      </StudioShell>
    );
  }

  if (bookQuery.isError) {
    return (
      <StudioShell>
        <h1 className="text-2xl font-semibold">Couldn’t load this book</h1>
        <p className="text-muted-foreground">
          {bookQuery.error instanceof Error ? bookQuery.error.message : "Please try again."}
        </p>
        <Button variant="link" asChild className="mt-4">
          <Link to="/library">Back to library</Link>
        </Button>
      </StudioShell>
    );
  }

  if (linkQuery.isLoading) {
    return (
      <StudioShell>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Preparing your reader…
        </div>
      </StudioShell>
    );
  }

  if (linkQuery.isError) {
    return (
      <StudioShell>
        <h1 className="text-2xl font-semibold">Reader unavailable</h1>
        <p className="text-muted-foreground">
          {linkQuery.error instanceof Error
            ? linkQuery.error.message
            : "You need an active membership to read this book."}
        </p>
        <Button variant="link" asChild className="mt-4">
          <Link to="/library">Back to library</Link>
        </Button>
      </StudioShell>
    );
  }

  const url = linkQuery.data?.url;
  if (!url) {
    return (
      <StudioShell>
        <p className="text-muted-foreground">Reader link is unavailable.</p>
      </StudioShell>
    );
  }

  const isPdf = book.format === "pdf";

  return (
    <StudioShell>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/library">
                <BookOpen className="mr-1 h-4 w-4" />
                Library
              </Link>
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold">{book.title}</h1>
              <p className="truncate text-xs text-muted-foreground">
                {book.author || "Unknown author"}
                {progressQuery.data ? ` · ${Math.round(progressQuery.data.percent)}% read` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void queryClient.invalidateQueries({ queryKey: ["book-read-link", bookId] })
              }
            >
              <RefreshCw className="mr-1 h-4 w-4" />
              Refresh link
            </Button>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm text-primary underline"
            >
              <ExternalLink className="h-3 w-3" />
              Open in new tab
            </a>
          </div>
        </div>

        {isPdf ? (
          <>
            <iframe
              title={`${book.title} PDF`}
              src={url}
              className="h-[calc(100vh-15rem)] w-full rounded-lg border bg-white"
              referrerPolicy="no-referrer"
            />
            <p className="text-xs text-muted-foreground">
              Progress is estimated from time spent in this viewer. For exact page tracking, use the
              open-in-new-tab option with a PDF reader that reports page changes.
            </p>
          </>
        ) : (
          <div className="flex h-[calc(100vh-15rem)] flex-col items-center justify-center gap-3 rounded-lg border bg-card p-8 text-center">
            <BookOpen className="h-10 w-10 text-muted-foreground" />
            <h2 className="text-xl font-semibold">EPUB reader not built in</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              This title is an EPUB file. Open it in your browser’s EPUB reader or download it to
              read offline.
            </p>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-primary underline"
            >
              Open file
            </a>
          </div>
        )}
      </div>
    </StudioShell>
  );
}
