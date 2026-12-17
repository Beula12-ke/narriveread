import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { importBooksCsv } from "@/lib/admin.functions";
import { parseCsv } from "@/lib/import-rules";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

type ImportResult = {
  ok: boolean;
  inserted: number;
  failed: number;
  errors: { line: number; error: string }[];
};

export const Route = createFileRoute("/_authenticated/admin/import")({
  component: ImportPage,
});

function ImportPage() {
  const [csv, setCsv] = useState("");
  const preview = csv.trim() ? parseCsv(csv) : [];
  const goodCount = preview.filter((p) => p.ok).length;
  const badCount = preview.filter((p) => !p.ok).length;

  const imp = useMutation<ImportResult, Error, void>({
    mutationFn: () => importBooksCsv({ data: { csv } }),
    onSuccess: (res) => {
      if (res.ok) {
        toast.success(`Imported ${res.inserted} books. ${res.failed} failed.`);
        setCsv("");
      } else {
        toast.error("Import failed — see errors below");
      }
    },
    onError: (e) => toast.error(e?.message ?? "Import failed"),
  });

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsv(text);
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Import books from CSV</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        First row must be headers. Required: <code>title</code>. Optional:{" "}
        <code>author, description, language, isbn, tags, format, kind, category, cover_url</code>.
        Imported rows start in <code>status = uploading</code>; attach files in the studio.
      </p>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">1. Load your CSV</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <input type="file" accept=".csv,text/csv" onChange={handleFile} />
          <Textarea
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            placeholder="title,author,category,format,kind&#10;My Book,Jane Doe,Fiction,pdf,ebook"
            className="min-h-[160px] font-mono text-xs"
          />
        </CardContent>
      </Card>

      {preview.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-base">
              2. Preview — {goodCount} valid, {badCount} invalid
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="max-h-64 divide-y overflow-auto text-sm">
              {preview.slice(0, 50).map((p, i) => (
                <li key={i} className="flex justify-between py-1">
                  <span>
                    Line {p.line}:{" "}
                    {p.ok ? p.row.title : <span className="text-destructive">{p.error}</span>}
                  </span>
                </li>
              ))}
            </ul>
            {preview.length > 50 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Showing first 50 rows of {preview.length}.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="mt-6 flex gap-2">
        <Button onClick={() => imp.mutate()} disabled={goodCount === 0 || imp.isPending}>
          {imp.isPending ? "Importing…" : `Import ${goodCount} book${goodCount === 1 ? "" : "s"}`}
        </Button>
      </div>
    </main>
  );
}
