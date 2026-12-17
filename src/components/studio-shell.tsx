import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ThemeToggle } from "@/components/theme-toggle";

export function StudioShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground">
      <div className={`mx-auto space-y-6 ${wide ? "max-w-5xl" : "max-w-4xl"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Brand />
          <div className="flex flex-wrap gap-2">
            <Button variant="studioNav" asChild>
              <Link to="/library">Library</Link>
            </Button>
            <Button variant="studioNav" asChild>
              <Link to="/studio">Studio</Link>
            </Button>
            <Button variant="studioNav" asChild>
              <Link to="/account">Account</Link>
            </Button>
            <ThemeToggle />
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}

const REVIEW_LABEL: Record<string, string> = {
  draft: "Draft",
  pending: "In review",
  approved: "Published",
  rejected: "Changes requested",
};

export function ReviewBadge({ review, status }: { review: string; status: string }) {
  const label =
    status === "archived"
      ? "Hidden"
      : status !== "ready"
        ? status === "failed"
          ? "Upload failed"
          : "Uploading"
        : (REVIEW_LABEL[review] ?? review);
  const tone =
    review === "rejected" || status === "failed"
      ? "border-destructive/50 text-destructive"
      : review === "approved" && status === "ready"
        ? "border-primary/50 text-primary"
        : "border-border text-muted-foreground";
  return <span className={`rounded-full border px-2 py-0.5 text-xs ${tone}`}>{label}</span>;
}

export const fieldClass =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm";

export const CATEGORIES = [
  "Fiction",
  "Non-fiction",
  "African literature",
  "Children",
  "Romance",
  "Thriller",
  "Biography",
  "Business",
  "Faith",
  "Poetry",
  "Education",
  "Other",
];

export type Meta = {
  title: string;
  author: string;
  category: string;
  language: string;
  description: string;
};
export const emptyMeta: Meta = {
  title: "",
  author: "",
  category: "",
  language: "",
  description: "",
};

export function MetaFields({
  value,
  onChange,
  disabled,
}: {
  value: Meta;
  onChange: (m: Meta) => void;
  disabled?: boolean;
}) {
  const set = (k: keyof Meta) => (e: { target: { value: string } }) =>
    onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid gap-3">
      <label className="grid gap-1 text-sm">
        Title
        <Input
          required
          maxLength={300}
          value={value.title}
          onChange={set("title")}
          disabled={disabled}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm">
          Author
          <Input
            maxLength={200}
            value={value.author}
            onChange={set("author")}
            disabled={disabled}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Category
          <select
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={value.category}
            onChange={set("category")}
            disabled={disabled}
          >
            <option value="">Choose…</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Language
          <Input
            maxLength={40}
            placeholder="e.g. English, Swahili"
            value={value.language}
            onChange={set("language")}
            disabled={disabled}
          />
        </label>
      </div>
      <label className="grid gap-1 text-sm">
        Description
        <Textarea
          maxLength={5000}
          rows={4}
          value={value.description}
          onChange={set("description")}
          disabled={disabled}
        />
      </label>
    </div>
  );
}

export function metaPayload(
  m: Meta,
  extra?: { coverUrl?: string; isbn?: string; tags?: string[] },
) {
  return {
    title: m.title.trim(),
    author: m.author.trim(),
    category: m.category,
    language: m.language.trim(),
    description: m.description.trim(),
    isbn: extra?.isbn ?? "",
    tags: extra?.tags ?? [],
    coverUrl: extra?.coverUrl ?? "",
  };
}
