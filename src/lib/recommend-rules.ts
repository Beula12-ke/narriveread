// Browser-safe rules for AI book recommendations (shared by the server function and tests).

export const MAX_RECOMMENDATIONS = 6;
export const MAX_REQUEST_CHARS = 500;
export const MAX_CANDIDATES = 150;

const STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "about",
  "something",
  "book",
  "books",
  "want",
  "would",
  "like",
  "read",
  "listen",
  "that",
  "this",
  "some",
  "any",
  "into",
  "from",
  "are",
  "have",
  "more",
  "really",
  "please",
  "looking",
  "audiobook",
  "audiobooks",
  "story",
  "stories",
  "me",
  "you",
  "can",
  "what",
  "who",
  "not",
  "but",
  "set",
]);

/** Search words pulled from a listener's request; letters and digits only so they are safe in a database filter. */
export function requestKeywords(text: string, max = 8): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words.filter((w) => w.length >= 3 && !STOP.has(w)))].slice(0, max);
}

export type RawPick = { id: string; reason: string };

/** Keeps only books that were actually offered from the library, without repeats, capped at MAX_RECOMMENDATIONS. */
export function validPicks(picks: RawPick[], candidateIds: Iterable<string>): RawPick[] {
  const allowed = new Set(candidateIds);
  const seen = new Set<string>();
  const out: RawPick[] = [];
  for (const p of picks) {
    if (!allowed.has(p.id) || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push({ id: p.id, reason: p.reason.trim().slice(0, 400) });
    if (out.length === MAX_RECOMMENDATIONS) break;
  }
  return out;
}
