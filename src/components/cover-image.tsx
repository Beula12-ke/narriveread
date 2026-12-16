import { useState } from "react";
import { cn } from "@/lib/utils";

export function CoverImage({
  src,
  title,
  className,
  alt,
}: {
  src?: string | null | undefined;
  title: string;
  className?: string;
  alt?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initial = title.trim().charAt(0).toUpperCase() || "?";

  if (!src || failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-gradient-to-br from-primary/80 via-primary to-primary/60 text-xl font-semibold text-primary-foreground",
          className,
        )}
        aria-hidden
      >
        {initial}
      </div>
    );
  }

  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      <img
        src={src}
        alt={alt ?? title}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
