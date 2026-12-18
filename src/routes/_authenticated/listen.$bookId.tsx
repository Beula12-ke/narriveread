import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { Headphones, Moon, Pause, Play, Redo2, SkipBack, SkipForward, Star, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { StudioShell } from "@/components/studio-shell";
import { pageHead } from "@/lib/page-head";
import { useCoverUrls } from "@/lib/covers";
import { formatClock, PLAYBACK_RATES, SLEEP_TIMER_MINUTES } from "@/lib/library-rules";
import { getChapterLink } from "@/lib/studio.functions";

export const Route = createFileRoute("/_authenticated/listen/$bookId")({
  head: () =>
    pageHead(
      "Listen — Narriva Read",
      "Listen to Narriva Read audiobooks with chapters, speed control, sleep timer and resume.",
    ),
  component: Player,
});

type Chapter = { id: string; title: string; position: number; duration_seconds: number };
type Sleep = null | { until: number } | "chapter";

function Player() {
  const { user } = Route.useRouteContext();
  const { bookId } = Route.useParams();
  const data = useQuery({
    queryKey: ["listen", bookId, user.id],
    queryFn: async () => {
      const [b, c, p] = await Promise.all([
        supabase
          .from("books")
          .select("id,title,author,cover_url,kind,status")
          .eq("id", bookId)
          .maybeSingle(),
        supabase
          .from("book_chapters")
          .select("id,title,position,duration_seconds")
          .eq("book_id", bookId)
          .eq("status", "ready")
          .order("position")
          .order("created_at"),
        supabase
          .from("listening_progress")
          .select("chapter_id,position_seconds,playback_rate")
          .eq("user_id", user.id)
          .eq("book_id", bookId)
          .maybeSingle(),
      ]);
      if (b.error) throw b.error;
      return { book: b.data, chapters: (c.data ?? []) as Chapter[], progress: p.data };
    },
    staleTime: Infinity,
  });

  if (data.isLoading)
    return (
      <StudioShell>
        <p className="text-muted-foreground">Loading…</p>
      </StudioShell>
    );
  const d = data.data;
  if (!d?.book || d.book.kind !== "audiobook")
    return (
      <StudioShell>
        <h1 className="text-2xl font-semibold">Audiobook unavailable</h1>
        <p className="text-muted-foreground">
          You need an active membership to listen, or this audiobook isn't published.
        </p>
        <Button variant="link" asChild>
          <Link to="/library">Back to library</Link>
        </Button>
      </StudioShell>
    );
  if (!d.chapters.length)
    return (
      <StudioShell>
        <h1 className="text-2xl font-semibold">{d.book.title}</h1>
        <p className="text-muted-foreground">No chapters are ready to play yet.</p>
      </StudioShell>
    );
  return <PlayerView userId={user.id} book={d.book} chapters={d.chapters} progress={d.progress} />;
}

function PlayerView({
  userId,
  book,
  chapters,
  progress,
}: {
  userId: string;
  book: { id: string; title: string; author: string; cover_url: string };
  chapters: Chapter[];
  progress: { chapter_id: string | null; position_seconds: number; playback_rate: number } | null;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    void (async () => {
      try {
        await supabase.rpc("increment_read_count", { _book_id: book.id });
      } catch {
        // silent — read count is best-effort
      }
    })();
  }, [book.id]);
  const activityRecorded = useRef(false);
  const recordActivity = async () => {
    if (activityRecorded.current) return;
    activityRecorded.current = true;
    try {
      await supabase.rpc("record_reading_activity");
    } catch {
      // best-effort
    }
  };
  const startChapter = chapters.find((c) => c.id === progress?.chapter_id) ?? chapters[0]!;
  const [currentId, setCurrentId] = useState(startChapter.id);
  const [queue, setQueue] = useState<string[]>(() =>
    chapters.slice(chapters.indexOf(startChapter) + 1).map((c) => c.id),
  );
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(Number(progress?.playback_rate ?? 1));
  const [sleep, setSleep] = useState<Sleep>(null);
  const [now, setNow] = useState(Date.now());
  const resumeAt = useRef(
    progress?.chapter_id === startChapter.id ? Number(progress.position_seconds) : 0,
  );
  const autoplay = useRef(false);
  const lastSaved = useRef(0);
  const linkFn = useServerFn(getChapterLink);
  const covers = useCoverUrls([book.cover_url]);
  const current = chapters.find((c) => c.id === currentId)!;
  const byId = new Map(chapters.map((c) => [c.id, c]));

  const { data: rating = null } = useQuery({
    enabled: Boolean(userId),
    queryKey: ["book-rating", book.id, userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_ratings")
        .select("rating")
        .eq("book_id", book.id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data?.rating ?? null;
    },
    staleTime: 60_000,
  });

  async function rateBook(next: number) {
    const { error } = await supabase
      .from("book_ratings")
      .upsert({ book_id: book.id, user_id: userId, rating: next }, { onConflict: "book_id,user_id" });
    if (error) toast.error(error instanceof Error ? error.message : "Could not save your rating.");
  }

  const save = useCallback(
    async (position: number, chapterId = currentId) => {
      lastSaved.current = Date.now();
      await supabase.from("listening_progress").upsert({
        user_id: userId,
        book_id: book.id,
        chapter_id: chapterId,
        position_seconds: Math.max(0, Math.floor(position)),
        playback_rate: rate,
        updated_at: new Date().toISOString(),
      });
      const percent = Math.round(
        (Number(position) / Math.max(Number(current.duration_seconds), 1)) * 100,
      );
      const wasNewlyFinished =
        percent >= 99 && !localStorage.getItem(`narriva-finished-${book.id}`);
      if (wasNewlyFinished && book.title) {
        localStorage.setItem(`narriva-finished-${book.id}`, "1");
        toast.success(`You finished "${book.title}". Well done.`, { duration: 6000 });
      }
    },
    [userId, book.id, currentId, rate, current.duration_seconds, book.title],
  );

  // Fetch a signed link whenever the chapter changes.
  useEffect(() => {
    let live = true;
    setUrl("");
    setError("");
    setTime(0);
    setDuration(Number(current.duration_seconds) || 0);
    linkFn({ data: { chapterId: currentId } })
      .then((r) => {
        if (live) setUrl(r.url);
      })
      .catch((e) => {
        const message = e instanceof Error ? e.message : "Could not load this chapter.";
        if (live) setError(message);
        toast.error(message);
      });
    return () => {
      live = false;
    };
  }, [currentId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = rate;
  }, [rate, url]);

  const play = useCallback(() => {
    void audio.current?.play().catch(() => setPlaying(false));
  }, []);
  const pause = useCallback(() => audio.current?.pause(), []);
  const seekBy = useCallback((s: number) => {
    const a = audio.current;
    if (a) a.currentTime = Math.max(0, Math.min((a.duration || 0) - 0.5, a.currentTime + s));
  }, []);

  const goTo = useCallback(
    (id: string, opts: { keepQueue?: boolean } = {}) => {
      void save(audio.current?.currentTime ?? 0);
      resumeAt.current = 0;
      autoplay.current = true;
      if (!opts.keepQueue) {
        const idx = chapters.findIndex((c) => c.id === id);
        setQueue(chapters.slice(idx + 1).map((c) => c.id));
      }
      setCurrentId(id);
    },
    [chapters, save],
  );

  const next = useCallback(() => {
    const [n, ...rest] = queue;
    if (!n) {
      pause();
      return;
    }
    setQueue(rest);
    goTo(n, { keepQueue: true });
  }, [queue, goTo, pause]);
  const prev = useCallback(() => {
    const a = audio.current;
    if (a && a.currentTime > 5) {
      a.currentTime = 0;
      return;
    }
    const idx = chapters.findIndex((c) => c.id === currentId);
    if (idx > 0) goTo(chapters[idx - 1]!.id);
  }, [chapters, currentId, goTo]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      )
        return;
      if (event.code === "Space") {
        event.preventDefault();
        if (playing) pause();
        else play();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (event.shiftKey) prev();
        else seekBy(-15);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (event.shiftKey) next();
        else seekBy(30);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setRate((value) => Math.min(2, Math.round((value + 0.25) * 4) / 4));
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setRate((value) => Math.max(0.75, Math.round((value - 0.25) * 4) / 4));
      } else if (event.key.toLowerCase() === "m") {
        if (audio.current) audio.current.muted = !audio.current.muted;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, pause, play, seekBy, prev, next]);

  // Sleep timer
  useEffect(() => {
    if (!sleep || sleep === "chapter") return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= sleep.until) {
        pause();
        setSleep(null);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [sleep, pause]);

  // Save on leaving the page / hiding the tab
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden" && audio.current)
        void save(audio.current.currentTime);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [save]);

  // Lock-screen / headphone controls and background playback
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const art = covers.get(book.cover_url);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: book.author || "Narriva Read",
      album: book.title,
      artwork: art ? [{ src: art }] : [],
    });
    const h: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", play],
      ["pause", pause],
      ["seekbackward", () => seekBy(-15)],
      ["seekforward", () => seekBy(30)],
      ["previoustrack", prev],
      ["nexttrack", next],
    ];
    for (const [a, fn] of h) {
      try {
        navigator.mediaSession.setActionHandler(a, fn);
      } catch {
        /* unsupported action */
      }
    }
    return () => {
      for (const [a] of h) {
        try {
          navigator.mediaSession.setActionHandler(a, null);
        } catch {
          /* ignore */
        }
      }
    };
  }, [current.title, book, covers, play, pause, seekBy, prev, next]);

  const sleepLeft =
    sleep && sleep !== "chapter" ? Math.max(0, Math.ceil((sleep.until - now) / 1000)) : 0;
  const art = covers.get(book.cover_url);

  return (
    <StudioShell>
      <section className="grid gap-6 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[180px_1fr]">
        {art ? (
          <img
            src={art}
            alt={`${book.title} cover`}
            className="aspect-square w-full rounded-xl object-cover"
          />
        ) : (
          <div className="flex aspect-square w-full items-center justify-center rounded-xl bg-secondary text-muted-foreground">
            <Headphones className="size-10" />
          </div>
        )}
        <div className="min-w-0 space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">{book.author || "Unknown author"}</p>
            <h1 className="text-3xl font-semibold">{book.title}</h1>
            <p className="mt-1 text-sm">
              Chapter {chapters.indexOf(current) + 1} of {chapters.length}:{" "}
              <span className="font-medium">{current.title}</span>
            </p>
            <div className="flex items-center gap-1 mt-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Rate ${n} stars`}
                  onClick={() => void rateBook(n)}
                  className="group/star p-0.5"
                >
                  <Star
                    className={`h-5 w-5 transition-transform duration-150 group-hover/star:scale-125 ${n <= (rating ?? 0) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground hover:text-yellow-400"}`}
                  />
                </button>
              ))}
              <span className="ml-1 text-xs text-muted-foreground">
                {rating === null ? "Rate this book" : `Your rating · ${rating}/5`}
              </span>
            </div>
          </div>
          <audio
            ref={audio}
            src={url || undefined}
            preload="metadata"
            onLoadedMetadata={(e) => {
              const a = e.currentTarget;
              setDuration(a.duration || 0);
              a.playbackRate = rate;
              if (resumeAt.current) {
                a.currentTime = resumeAt.current;
                resumeAt.current = 0;
              }
              if (autoplay.current) {
                autoplay.current = false;
                play();
              }
            }}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setTime(t);
              if (Date.now() - lastSaved.current > 10000) void save(t);
            }}
            onPlay={() => {
              setPlaying(true);
              const startAt = audio.current?.currentTime ?? 0;
              window.setTimeout(() => {
                const a = audio.current;
                if (a && !a.paused && a.currentTime >= startAt + 5) void recordActivity();
              }, 5000);
            }}
            onPause={(e) => {
              setPlaying(false);
              void save(e.currentTarget.currentTime);
            }}
            onEnded={() => {
              if (sleep === "chapter") {
                setSleep(null);
                setPlaying(false);
                void save(0, queue[0] ?? currentId);
                if (queue[0]) {
                  setQueue(queue.slice(1));
                  resumeAt.current = 0;
                  setCurrentId(queue[0]);
                }
                return;
              }
              next();
            }}
            onError={() => {
              if (url) setError("This chapter could not be played. Try again in a moment.");
            }}
          />
          <div className="space-y-1">
            <Slider
              aria-label="Position"
              min={0}
              max={Math.max(1, duration)}
              step={1}
              value={[Math.min(time, duration || time)]}
              onValueChange={([v]) => {
                if (audio.current && v !== undefined) audio.current.currentTime = v;
              }}
              disabled={!url}
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{formatClock(time)}</span>
              <span>-{formatClock(Math.max(0, duration - time))}</span>
            </div>
          </div>
          <div className="flex items-center justify-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Previous chapter" onClick={prev}>
              <SkipBack />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Back 15 seconds"
              onClick={() => seekBy(-15)}
              disabled={!url}
            >
              <Undo2 />
            </Button>
            <Button
              variant="studio"
              size="lg"
              className="size-14 rounded-full"
              aria-label={playing ? "Pause" : "Play"}
              disabled={!url}
              onClick={() => (playing ? pause() : play())}
            >
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Forward 30 seconds"
              onClick={() => seekBy(30)}
              disabled={!url}
            >
              <Redo2 />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next chapter"
              onClick={next}
              disabled={!queue.length}
            >
              <SkipForward />
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-center text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              Speed
              <select
                aria-label="Playback speed"
                className="h-8 rounded-md border border-input bg-background px-2"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
              >
                {PLAYBACK_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <Moon className="size-4" />
              Sleep
              <select
                aria-label="Sleep timer"
                className="h-8 rounded-md border border-input bg-background px-2"
                value={sleep === null ? "" : sleep === "chapter" ? "chapter" : "timer"}
                onChange={(e) => {
                  const v = e.target.value;
                  setNow(Date.now());
                  setSleep(
                    v === ""
                      ? null
                      : v === "chapter"
                        ? "chapter"
                        : { until: Date.now() + Number(v) * 60000 },
                  );
                }}
              >
                <option value="">Off</option>
                {SLEEP_TIMER_MINUTES.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
                <option value="chapter">End of chapter</option>
                {sleep && sleep !== "chapter" && (
                  <option value="timer" hidden>
                    {formatClock(sleepLeft)} left
                  </option>
                )}
              </select>
            </label>
            {sleep && (
              <span className="text-muted-foreground">
                {sleep === "chapter"
                  ? "Stops after this chapter"
                  : `Stops in ${formatClock(sleepLeft)}`}
              </span>
            )}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Space play/pause · ← → skip 15s/30s · Shift + ←/→ chapters · ↑ ↓ speed · M mute
          </p>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">Chapters</h2>
          <ol className="divide-y divide-border rounded-2xl border border-border bg-card">
            {chapters.map((c, i) => (
              <li
                key={c.id}
                className={`flex items-center gap-2 p-3 ${c.id === currentId ? "bg-secondary/50" : ""}`}
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  onClick={() => goTo(c.id)}
                >
                  <span className="w-6 text-sm text-muted-foreground">{i + 1}</span>
                  <span
                    className={`truncate ${c.id === currentId ? "font-semibold text-primary" : ""}`}
                  >
                    {c.title}
                  </span>
                </button>
                <span className="text-xs text-muted-foreground">
                  {formatClock(Number(c.duration_seconds))}
                </span>
                {c.id !== currentId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setQueue((q) => [c.id, ...q.filter((x) => x !== c.id)])}
                  >
                    Play next
                  </Button>
                )}
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">Up next</h2>
          <ol className="divide-y divide-border rounded-2xl border border-border bg-card">
            {queue.map(
              (id) =>
                byId.get(id) && (
                  <li key={id} className="flex items-center gap-2 p-3">
                    <span className="min-w-0 flex-1 truncate">{byId.get(id)!.title}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setQueue((q) => q.filter((x) => x !== id))}
                    >
                      Remove
                    </Button>
                  </li>
                ),
            )}
            {queue.length === 0 && (
              <li className="p-3 text-sm text-muted-foreground">
                Nothing queued — playback stops after this chapter.
              </li>
            )}
          </ol>
          {queue.length < chapters.length - 1 && (
            <Button
              variant="link"
              className="px-0"
              onClick={() =>
                setQueue(chapters.slice(chapters.indexOf(current) + 1).map((c) => c.id))
              }
            >
              Reset queue to book order
            </Button>
          )}
        </div>
      </section>
    </StudioShell>
  );
}
