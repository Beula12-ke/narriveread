import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WelcomeModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem("narriva-seen-welcome")) setOpen(true);
  }, []);

  function dismiss() {
    localStorage.setItem("narriva-seen-welcome", "1");
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="relative w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl">
        <button
          aria-label="Close"
          onClick={dismiss}
          className="absolute right-4 top-4 rounded-full p-1 hover:bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 id="welcome-title" className="text-2xl font-semibold">
          Welcome to Narriva Read
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Read ebooks, listen to audiobooks, and keep your progress in one place.
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          <li>• <strong>Browse</strong> the catalogue and save books to lists</li>
          <li>• <strong>Read or listen</strong> — we remember where you stopped</li>
          <li>• <strong>Rate</strong> books and build a reading streak</li>
        </ul>
        <Button className="mt-6 w-full" variant="studio" onClick={dismiss}>
          Start exploring
        </Button>
      </div>
    </div>
  );
}
