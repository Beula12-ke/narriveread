import { useState } from "react";
import { Star } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/account-provider";
import { cn } from "@/lib/utils";

type StarRatingInputProps = {
  bookId: string;
  value: number | null;
  onChange: (rating: number) => void;
  className?: string | undefined;
  size?: number | undefined;
};

export function StarRatingInput({
  bookId,
  value,
  onChange,
  className,
  size = 16,
}: StarRatingInputProps) {
  const { user } = useAccount();
  const [busy, setBusy] = useState(false);

  async function rate(next: number) {
    if (!user) {
      toast.error("Sign in to rate this book.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase
        .from("book_ratings")
        .upsert(
          { book_id: bookId, user_id: user.id, rating: next },
          { onConflict: "book_id,user_id" },
        );
      if (error) throw error;
      onChange(next);
      toast.success(`Your ${next}-star rating saved.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your rating.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={cn("flex flex-wrap items-center gap-1", className)}
      role="group"
      aria-label={`Your rating: ${value ?? "not rated"} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={busy}
          onClick={() => void rate(star)}
          aria-label={`Rate ${star} star${star === 1 ? "" : "s"}`}
          aria-pressed={value === star}
          className="rounded p-0.5 text-amber-500 transition hover:scale-110 hover:text-amber-600 disabled:opacity-50"
        >
          <Star
            size={size}
            strokeWidth={1.5}
            fill={value !== null && star <= value ? "currentColor" : "none"}
          />
        </button>
      ))}
      <span className="ml-1 text-xs text-muted-foreground">
        {value === null ? "Rate this book" : `Your rating · ${value}/5`}
      </span>
    </div>
  );
}

type StarRatingProps = {
  bookId: string;
  className?: string;
  size?: number;
};

export function StarRating({ bookId, className, size = 16 }: StarRatingProps) {
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const { data: value, isLoading } = useQuery({
    enabled: Boolean(user),
    queryKey: ["book-rating", bookId, user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("book_ratings")
        .select("rating")
        .eq("book_id", bookId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data?.rating ?? null;
    },
    staleTime: 60_000,
  });

  if (isLoading) return <div className={cn("h-5 animate-pulse", className)} aria-hidden />;

  return (
    <StarRatingInput
      bookId={bookId}
      value={value ?? null}
      onChange={() =>
        void queryClient.invalidateQueries({ queryKey: ["book-rating", bookId, user?.id] })
      }
      className={className}
      size={size}
    />
  );
}
