// HMAC-SHA256 tokens shared with the PHP scripts on cPanel (cpanel/public_html/library-api).
// Format: base64url(JSON payload) + "." + base64url(HMAC_SHA256(secret, payloadPart))
const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): Uint8Array {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
}

export function storageConfig() {
  const baseUrl = process.env["CPANEL_LIBRARY_URL"]?.replace(/\/+$/, "");
  const secret = process.env["CPANEL_SIGNING_SECRET"];
  if (!baseUrl || !secret || secret.length < 32) {
    throw new Error(
      "Book storage is not connected yet. Finish the cPanel setup and add the storage settings.",
    );
  }
  return { baseUrl, secret };
}

async function key(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function signToken(payload: Record<string, unknown>, secret: string): Promise<string> {
  const part = b64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await key(secret), enc.encode(part)));
  return `${part}.${b64url(sig)}`;
}

export async function verifyToken(
  token: string,
  secret: string,
): Promise<Record<string, unknown> | null> {
  const [part, sig] = token.split(".");
  if (!part || !sig) return null;
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await key(secret),
      fromB64url(sig) as Uint8Array<ArrayBuffer>,
      enc.encode(part),
    );
    if (!ok) return null;
  } catch {
    return null;
  }
  try {
    return JSON.parse(new TextDecoder().decode(fromB64url(part))) as Record<string, unknown>;
  } catch {
    return null;
  }
}
