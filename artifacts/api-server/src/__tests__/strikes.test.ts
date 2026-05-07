import { describe, it, expect } from "vitest";
import { refundTierLabel } from "../utils/refund";

/**
 * Pure logic tests for strike evaluation thresholds.
 * (The async evaluateStrikes function requires DB; those are integration tests.)
 *
 * We extract the pure threshold logic inline here to keep tests fast and DB-free.
 */
function classifyStrikes(
  noShowsLast30: number,
  noShowsLast60: number,
): "active" | "flagged" | "suspended" {
  if (noShowsLast60 >= 3) return "suspended";
  if (noShowsLast30 >= 2) return "flagged";
  return "active";
}

describe("Strike evaluation thresholds", () => {
  it("returns active with 0 no-shows", () => {
    expect(classifyStrikes(0, 0)).toBe("active");
  });

  it("returns active with 1 no-show in 30 days", () => {
    expect(classifyStrikes(1, 1)).toBe("active");
  });

  it("returns flagged with 2 no-shows in 30 days", () => {
    expect(classifyStrikes(2, 2)).toBe("flagged");
  });

  it("returns flagged with 2 no-shows in 30 days and only 2 in 60 days", () => {
    expect(classifyStrikes(2, 2)).toBe("flagged");
  });

  it("returns suspended with 3 no-shows in 60 days", () => {
    expect(classifyStrikes(0, 3)).toBe("suspended");
  });

  it("suspension takes precedence over flagging (3 in 60d including 2 in 30d)", () => {
    expect(classifyStrikes(2, 3)).toBe("suspended");
  });

  it("returns suspended with 4 no-shows in 60 days", () => {
    expect(classifyStrikes(3, 4)).toBe("suspended");
  });
});

describe("refundTierLabel", () => {
  it("returns full for > 24h", () => {
    expect(refundTierLabel(25)).toBe("full");
  });

  it("returns partial for between 1h and 24h", () => {
    expect(refundTierLabel(12)).toBe("partial");
    expect(refundTierLabel(1.01)).toBe("partial");
  });

  it("returns none for exactly 1h", () => {
    expect(refundTierLabel(1)).toBe("none");
  });

  it("returns none for < 1h", () => {
    expect(refundTierLabel(0.5)).toBe("none");
    expect(refundTierLabel(0)).toBe("none");
  });
});
