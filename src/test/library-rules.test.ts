import { describe, expect, it } from "vitest";
import {
  audioSignatureOk,
  audiobookStatus,
  canEditSubmission,
  canSubmitForReview,
  initialReviewStatus,
} from "@/lib/library-rules";

describe("contributor review rules", () => {
  it("contributor uploads start as drafts, admin uploads are approved", () => {
    expect(initialReviewStatus(false)).toBe("draft");
    expect(initialReviewStatus(true)).toBe("approved");
  });

  it("contributors cannot edit pending or approved submissions", () => {
    expect(canEditSubmission("draft", false)).toBe(true);
    expect(canEditSubmission("rejected", false)).toBe(true);
    expect(canEditSubmission("pending", false)).toBe(false);
    expect(canEditSubmission("approved", false)).toBe(false);
    expect(canEditSubmission("approved", true)).toBe(true);
  });

  it("submitting for review requires the copyright confirmation", () => {
    expect(canSubmitForReview({ review_status: "draft", status: "ready" }, false)).toBe(false);
    expect(canSubmitForReview({ review_status: "draft", status: "ready" }, true)).toBe(true);
  });

  it("submitting for review requires finished uploads", () => {
    expect(canSubmitForReview({ review_status: "draft", status: "uploading" }, true)).toBe(false);
  });
});

describe("audiobooks", () => {
  it("is ready only when every chapter is uploaded", () => {
    expect(audiobookStatus([])).toBe("uploading");
    expect(audiobookStatus([{ status: "ready" }, { status: "uploading" }])).toBe("uploading");
    expect(audiobookStatus([{ status: "ready" }, { status: "ready" }])).toBe("ready");
  });

  it("accepts real MP3 and M4A signatures and rejects others", () => {
    expect(audioSignatureOk("mp3", new Uint8Array([0x49, 0x44, 0x33, 4]))).toBe(true);
    expect(audioSignatureOk("mp3", new Uint8Array([0xff, 0xfb, 0x90]))).toBe(true);
    expect(audioSignatureOk("mp3", new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe(false);
    expect(audioSignatureOk("m4a", new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]))).toBe(
      true,
    );
    expect(audioSignatureOk("m4a", new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0]))).toBe(false);
  });
});
