import { createSHA256 } from "hash-wasm";
import { MAX_BOOK_BYTES } from "@/lib/library.functions";
import { audioSignatureOk, type AudioFormat } from "@/lib/library-rules";

export type BookFormat = "pdf" | "epub";

/** Checks extension, size and real signature bytes of an MP3/M4A chapter. */
export async function validateAudioFile(
  file: File,
): Promise<{ format: AudioFormat } | { error: string }> {
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext !== "mp3" && ext !== "m4a") return { error: "Only MP3 and M4A audio files are allowed." };
  if (file.size === 0) return { error: "The file is empty." };
  if (file.size > MAX_BOOK_BYTES) return { error: "The file is larger than 1 GB." };
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!audioSignatureOk(ext, head))
    return { error: `This is not a valid ${ext.toUpperCase()} file.` };
  return { format: ext };
}

/** Reads the playing time of a local audio file (0 when the browser cannot tell). */
export function audioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    const done = (v: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(v) ? v : 0);
    };
    const timer = setTimeout(() => done(0), 15000);
    a.preload = "metadata";
    a.onloadedmetadata = () => {
      clearTimeout(timer);
      done(a.duration);
    };
    a.onerror = () => {
      clearTimeout(timer);
      done(0);
    };
    a.src = url;
  });
}

/** Checks extension, size and the file's real signature bytes. */
export async function validateBookFile(
  file: File,
): Promise<{ format: BookFormat } | { error: string }> {
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext !== "pdf" && ext !== "epub") return { error: "Only PDF and EPUB files are allowed." };
  if (file.size === 0) return { error: "The file is empty." };
  if (file.size > MAX_BOOK_BYTES) return { error: "The file is larger than 1 GB." };
  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const text = new TextDecoder("latin1").decode(head);
  if (ext === "pdf" && !text.startsWith("%PDF-")) return { error: "This is not a valid PDF file." };
  if (
    ext === "epub" &&
    !(text.startsWith("PK\u0003\u0004") && text.includes("mimetypeapplication/epub+zip"))
  ) {
    return { error: "This is not a valid EPUB file." };
  }
  return { format: ext };
}

export async function hashFile(
  file: File,
  onProgress: (fraction: number) => void,
): Promise<string> {
  const hasher = await createSHA256();
  hasher.init();
  const step = 8 * 1024 * 1024;
  for (let at = 0; at < file.size; at += step) {
    hasher.update(new Uint8Array(await file.slice(at, at + step).arrayBuffer()));
    onProgress(Math.min(1, (at + step) / file.size));
  }
  return hasher.digest("hex");
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      await wait(1000 * 2 ** i);
    }
  }
  throw last;
}

async function call(url: string, token: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Storage server responded ${res.status}`);
  return body;
}

/** Sends the file to the cPanel receiver in chunks, skipping chunks it already has. Returns the signed receipt. */
export async function sendChunks(
  file: File,
  ticket: { uploadUrl: string; token: string; chunkSize: number; chunks: number },
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const { uploadUrl, token, chunkSize, chunks } = ticket;
  const status = await withRetry(() => call(`${uploadUrl}?action=status`, token));
  const have = new Set<number>(status.received ?? []);
  let done = have.size;
  onProgress(done / chunks);
  for (let i = 0; i < chunks; i++) {
    if (signal.aborted) throw new Error("Upload cancelled.");
    if (have.has(i)) continue;
    const blob = file.slice(i * chunkSize, (i + 1) * chunkSize);
    await withRetry(() =>
      call(`${uploadUrl}?action=chunk&index=${i}`, token, {
        method: "POST",
        body: blob,
        headers: { "Content-Type": "application/octet-stream" },
      }),
    );
    done++;
    onProgress(done / chunks);
  }
  const fin = await withRetry(() =>
    call(`${uploadUrl}?action=finalize`, token, { method: "POST" }),
  );
  if (typeof fin.receipt !== "string")
    throw new Error("The storage server did not confirm the file.");
  return fin.receipt;
}
