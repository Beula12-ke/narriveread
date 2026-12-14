import { describe, expect, it } from "vitest";
import { MAX_RECOMMENDATIONS, requestKeywords, validPicks } from "@/lib/recommend-rules";

describe("AI recommendations", () => {
  it("only recommends books that exist in the library", () => {
    const picks = validPicks(
      [
        { id: "a", reason: "x" },
        { id: "made-up", reason: "y" },
      ],
      ["a", "b"],
    );
    expect(picks.map((p) => p.id)).toEqual(["a"]);
  });

  it("never repeats a book and returns at most six", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `b${i}`);
    const picks = validPicks(
      [
        { id: "b0", reason: "" },
        { id: "b0", reason: "" },
        ...ids.map((id) => ({ id, reason: "" })),
      ],
      ids,
    );
    expect(MAX_RECOMMENDATIONS).toBe(6);
    expect(picks.map((p) => p.id)).toEqual(["b0", "b1", "b2", "b3", "b4", "b5"]);
  });

  it("search words drop punctuation that could break a database filter", () => {
    expect(requestKeywords("Kenyan history, (1950s) & Mau-Mau!")).toEqual([
      "kenyan",
      "history",
      "1950s",
      "mau",
    ]);
  });
});
