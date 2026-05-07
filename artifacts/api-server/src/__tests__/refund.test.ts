import { describe, it, expect } from "vitest";
import { calculateRefund } from "../utils/refund";

describe("calculateRefund", () => {
  const fee = 100;

  it("returns 100% refund when cancelled more than 24h before slot", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-08T09:00:00Z"); // ~49h before
    expect(calculateRefund(slotTime, cancelTime, fee)).toBe(100);
  });

  it("returns 50% refund when cancelled between 1h and 24h before slot", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-09T20:00:00Z"); // ~14h before
    expect(calculateRefund(slotTime, cancelTime, fee)).toBe(50);
  });

  it("returns 50% refund when cancelled exactly 1 hour and 1 minute before slot", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-10T08:59:00Z"); // 61 min before
    expect(calculateRefund(slotTime, cancelTime, fee)).toBe(50);
  });

  it("returns 0 refund when cancelled exactly 1 hour before slot", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-10T09:00:00Z"); // exactly 1h before
    expect(calculateRefund(slotTime, cancelTime, fee)).toBe(0);
  });

  it("returns 0 refund when cancelled less than 1h before slot", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-10T09:30:00Z"); // 30 min before
    expect(calculateRefund(slotTime, cancelTime, fee)).toBe(0);
  });

  it("returns 0 refund when cancelled after the slot has started", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-10T10:30:00Z"); // 30 min after
    expect(calculateRefund(slotTime, cancelTime, fee)).toBe(0);
  });

  it("handles fractional fees correctly (50% of 49.9)", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-09T20:00:00Z"); // 14h before
    expect(calculateRefund(slotTime, cancelTime, 49.9)).toBeCloseTo(24.95);
  });

  it("handles boundary at exactly 24h", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-09T10:00:00Z"); // exactly 24h before
    expect(calculateRefund(slotTime, cancelTime, fee)).toBe(50);
  });

  it("handles boundary just over 24h", () => {
    const slotTime = new Date("2025-01-10T10:00:00Z");
    const cancelTime = new Date("2025-01-09T09:59:00Z"); // 24h + 1min before
    expect(calculateRefund(slotTime, cancelTime, fee)).toBe(100);
  });
});
