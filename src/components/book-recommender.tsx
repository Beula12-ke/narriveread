import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Headphones, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCoverUrls } from "@/lib/covers";
import { recommendBooks, type RecommendResult } from "@/lib/recommend.functions";
import { MAX_REQUEST_CHARS } from "@/lib/recommend-rules";

type Kind = "all" | "ebook" | "audiobook";

export function BookRecommender({
  saved,
  onRead,
  onSave,
}: {
  saved: Set<string> | undefined;
  onRead: (id: string, download: boolean) => void;
  onSave: (id: string) => void;
}) {
  const ask = useServerFn(recommendBooks);
  const [request, setRequest] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RecommendResult | null>(null);
  const covers = useCoverUrls(result?.picks.map((p) => p.cover_url) ?? []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (request.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      setResult(await ask({ data: { request: request.trim(), kind } }));
    } catch {
      setResult({
        summary: "",
        picks: [],
        error: "Could not get recommendations right now. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Sparkles className="size-5 text-primary" />
          Find me something
        </h2>
        <p className="text-sm text-muted-foreground">
          Describe what you're in the mood for and we'll pick matching books from the library.
        </p>
      </div>
      <form onSubmit={(e) => void submit(e)} className="space-y-3">
        <Textarea
          value={request}
          maxLength={MAX_REQUEST_CHARS}
          rows={3}
          aria-label="Describe what you want to read or listen to"
          placeholder="e.g. An uplifting story about a young woman starting a business in Nairobi, something I can listen to on my commute"
          onChange={(e) => setRequest(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          {(["all", "ebook", "audiobook"] as const).map((k) => (
            <Button
              type="button"
              key={k}
              size="sm"
              variant={kind === k ? "studio" : "studioNav"}
              onClick={() => setKind(k)}
            >
              {k === "all" ? "Anything" : k === "ebook" ? "To read" : "To listen"}
            </Button>
          ))}
          <Button
            type="submit"
            variant="studio"
            className="ml-auto"
            disabled={busy || request.trim().length < 3}
          >
            {busy ? "Finding books…" : "Recommend books"}
          </Button>
        </div>
      </form>
      {result?.error && (
        <p role="alert" className="text-sm text-destructive">
          {result.error}
        </p>
      )}
      {result && !result.error && (
        <div className="space-y-3" aria-live="polite">
          {result.summary && <p className="text-sm">{result.summary}</p>}
          {result.picks.length > 0 && (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {result.picks.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {covers.get(b.cover_url) ? (
                      <img
                        src={covers.get(b.cover_url)}
                        alt=""
                        className="h-14 w-10 shrink-0 rounded object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded bg-secondary text-muted-foreground">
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
                        {b.kind === "audiobook" ? "Audiobook" : b.format.toUpperCase()}
                        {b.category ? ` · ${b.category}` : ""}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{b.reason}</p>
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
                      <Button variant="studio" size="sm" onClick={() => onRead(b.id, false)}>
                        Read
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={saved?.has(b.id)}
                      onClick={() => onSave(b.id)}
                    >
                      {saved?.has(b.id) ? "Saved" : "Save"}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
