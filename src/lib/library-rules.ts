// Browser-safe rules shared by the studio, admin pages and server functions.
export type ReviewStatus = "draft" | "pending" | "approved" | "rejected";
export type AudioFormat = "mp3" | "m4a";

/** Admin uploads go live directly; contributor uploads start as drafts. */
export function initialReviewStatus(isAdmin: boolean): ReviewStatus {
  return isAdmin ? "approved" : "draft";
}

/** Contributors may edit only drafts and rejected submissions; admins may edit anything. */
export function canEditSubmission(review: ReviewStatus, isAdmin: boolean): boolean {
  return isAdmin || review === "draft" || review === "rejected";
}

/** A submission can go to review once its files are fully uploaded and rights are confirmed. */
export function canSubmitForReview(
  book: { review_status: ReviewStatus; status: string },
  rightsConfirmed: boolean,
): boolean {
  return (
    rightsConfirmed &&
    book.status === "ready" &&
    (book.review_status === "draft" || book.review_status === "rejected")
  );
}

/** An audiobook is ready only when it has chapters and every chapter finished uploading. */
export function audiobookStatus(chapters: { status: string }[]): "ready" | "uploading" {
  return chapters.length > 0 && chapters.every((c) => c.status === "ready") ? "ready" : "uploading";
}

/** Checks the real signature bytes of an audio file (ID3 tag or MPEG frame sync for MP3, "ftyp" box for M4A). */
export function audioSignatureOk(format: AudioFormat, head: Uint8Array): boolean {
  if (format === "mp3") {
    const id3 = head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33;
    const sync = head[0] === 0xff && ((head[1] ?? 0) & 0xe0) === 0xe0;
    return id3 || sync;
  }
  return head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70;
}

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export const SLEEP_TIMER_MINUTES = [15, 30, 45, 60] as const;

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    sec = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

/** Admins cannot suspend themselves or another admin (remove the admin role first). */
export function canSuspend(actorId: string, target: { id: string; isAdmin: boolean }): boolean {
  return actorId !== target.id && !target.isAdmin;
}

/** Admins cannot remove their own admin role, and the last admin can never be removed. */
export function canRevokeAdmin(actorId: string, targetId: string, adminCount: number): boolean {
  return actorId !== targetId && adminCount > 1;
}

export const BILLING_INTERVALS = ["free", "monthly", "quarterly", "annual"] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

/** Default membership end date when an admin grants a plan manually (null = no expiry). */
export function membershipExpiry(interval: BillingInterval, from: Date): Date | null {
  const d = new Date(from);
  if (interval === "free") return null;
  d.setMonth(d.getMonth() + (interval === "monthly" ? 1 : interval === "quarterly" ? 3 : 12));
  return d;
}
