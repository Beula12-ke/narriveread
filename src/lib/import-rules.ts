export type CsvBookRow = {
  title: string;
  author?: string;
  description?: string;
  language?: string;
  isbn?: string;
  tags?: string;
  format?: string | undefined;
  kind?: string | undefined;
  category?: string;
  cover_url?: string;
};

export type ParsedRow =
  { ok: true; row: CsvBookRow; line: number } | { ok: false; line: number; error: string };

export function parseCsv(input: string): ParsedRow[] {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  // Split respecting simple quotes
  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === "," && !inQ) {
        out.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out.map((s) => s.trim());
  };

  const firstLine = lines[0];
  if (!firstLine) return [];
  const headers = splitLine(firstLine).map((h) => h.toLowerCase());
  const col = (name: string) => headers.indexOf(name);

  const iTitle = col("title");
  const iAuthor = col("author");
  const iDesc = col("description");
  const iLang = col("language");
  const iIsbn = col("isbn");
  const iTags = col("tags");
  const iFormat = col("format");
  const iKind = col("kind");
  const iCat = col("category");
  const iCover = col("cover_url");

  if (iTitle === -1) {
    return [{ ok: false, line: 1, error: "Header must include a 'title' column" }];
  }

  const results: ParsedRow[] = [];
  for (let li = 1; li < lines.length; li++) {
    const line = lines[li];
    if (!line) continue;
    const cells = splitLine(line);
    const title = cells[iTitle] ?? "";
    if (!title) {
      results.push({ ok: false, line: li + 1, error: "Missing title" });
      continue;
    }
    if (title.length > 300) {
      results.push({ ok: false, line: li + 1, error: "Title longer than 300 chars" });
      continue;
    }
    const formatRaw = cells[iFormat] ?? "";
    const format = formatRaw.toLowerCase();
    if (format && !["pdf", "epub", "audio"].includes(format)) {
      results.push({ ok: false, line: li + 1, error: `Unknown format "${format}"` });
      continue;
    }
    const kindRaw = cells[iKind] ?? "";
    const kind = kindRaw.toLowerCase();
    if (kind && !["ebook", "audiobook"].includes(kind)) {
      results.push({ ok: false, line: li + 1, error: `Unknown kind "${kind}"` });
      continue;
    }
    results.push({
      ok: true,
      line: li + 1,
      row: {
        title,
        author: cells[iAuthor] ?? "",
        description: cells[iDesc] ?? "",
        language: cells[iLang] ?? "",
        isbn: cells[iIsbn] ?? "",
        tags: cells[iTags] ?? "",
        format: format || undefined,
        kind: kind || undefined,
        category: cells[iCat] ?? "",
        cover_url: cells[iCover] ?? "",
      },
    });
  }
  return results;
}
