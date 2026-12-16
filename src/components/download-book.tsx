import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getBookLink } from "@/lib/library.functions";

export function DownloadBook({ bookId, kind }: { bookId: string; kind: string }) {
  const [busy, setBusy] = useState(false);
  const link = useServerFn(getBookLink);

  async function download() {
    setBusy(true);
    try {
      const { url, filename } = await link({ data: { bookId, download: true } });
      const a = document.createElement("a");
      a.href = url;
      a.download = filename ?? "book";
      a.rel = "noopener";
      a.click();
      toast.success("Download started");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed");
    } finally {
      setBusy(false);
    }
  }

  if (kind === "audiobook") return null;

  return (
    <Button variant="outline" onClick={download} disabled={busy}>
      <Download className="mr-2 h-4 w-4" />
      {busy ? "Preparing…" : "Download"}
    </Button>
  );
}
