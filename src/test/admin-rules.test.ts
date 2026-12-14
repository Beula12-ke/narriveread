import { describe, expect, it } from "vitest";
import { canRevokeAdmin, canSuspend, membershipExpiry } from "@/lib/library-rules";

describe("admin account rules", () => {
  it("an admin cannot suspend themselves", () => {
    expect(canSuspend("a", { id: "a", isAdmin: true })).toBe(false);
  });
  it("another admin cannot be suspended until their admin role is removed", () => {
    expect(canSuspend("a", { id: "b", isAdmin: true })).toBe(false);
    expect(canSuspend("a", { id: "b", isAdmin: false })).toBe(true);
  });
  it("the last admin can never be removed, nor can you remove yourself", () => {
    expect(canRevokeAdmin("a", "b", 1)).toBe(false);
    expect(canRevokeAdmin("a", "a", 3)).toBe(false);
    expect(canRevokeAdmin("a", "b", 2)).toBe(true);
  });
});

describe("manual membership length", () => {
  const start = new Date("2026-01-15T00:00:00Z");
  it("monthly, quarterly and annual plans run 1, 3 and 12 months", () => {
    expect(membershipExpiry("monthly", start)?.toISOString().slice(0, 10)).toBe("2026-02-15");
    expect(membershipExpiry("quarterly", start)?.toISOString().slice(0, 10)).toBe("2026-04-15");
    expect(membershipExpiry("annual", start)?.toISOString().slice(0, 10)).toBe("2027-01-15");
  });
  it("the free plan never expires", () => {
    expect(membershipExpiry("free", start)).toBeNull();
  });
});
