import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";

type Props = {
  bookId: string;
  currentUrl?: string | null;
  onUploaded: (path: string) => void;
};

export function CoverUploader({ bookId, currentUrl, onUploaded }: Props) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function handleFile(file: File) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      toast.error("Cover must be JPG, PNG, or WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Cover must be smaller than 5 MB.");
      return;
    }

    setBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not signed in");
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${u.user.id}/covers/${bookId}-${Date.now()}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from("book-covers")
        .upload(path, file, { upsert: true, cacheControl: "3600" });
      if (upErr) throw upErr;

      const reader = new FileReader();
      reader.onload = () => setPreview(String(reader.result));
      reader.readAsDataURL(file);

      onUploaded(path);
      toast.success("Cover uploaded");
    } catch (e: any) {
      toast.error(e?.message ?? "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {(preview || currentUrl) ? (
          <div className="relative aspect-[2/3] w-24 overflow-hidden rounded border bg-muted">
            <img
              src={preview ?? currentUrl ?? ""}
              alt="Cover preview"
              className="h-full w-full object-cover"
            />
            {preview && (
              <button
                aria-label="Remove preview"
                onClick={() => setPreview(null)}
                className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex aspect-[2/3] w-24 items-center justify-center rounded border border-dashed bg-muted text-xs text-muted-foreground">
            No cover
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <Upload className="mr-2 h-4 w-4" />
          {busy ? "Uploading…" : "Upload cover"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">JPG, PNG, or WebP · up to 5 MB</p>
    </div>
  );
}
