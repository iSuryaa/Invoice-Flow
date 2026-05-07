/**
 * Calculates the refund amount for a cancelled booking based on how far in advance
 * the cancellation was made relative to the slot start time.
 *
 * Rules:
 *   diff > 24 hours  → 100% refund
 *   1h < diff ≤ 24h  →  50% refund
 *   diff ≤ 1 hour    →   0% refund (no refund)
 */
export function calculateRefund(
  slotTime: Date,
  cancelTime: Date,
  platformFee: number,
): number {
  const diffMs = slotTime.getTime() - cancelTime.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffHours > 24) {
    return platformFee;
  } else if (diffHours > 1) {
    return platformFee * 0.5;
  } else {
    return 0;
  }
}

/**
 * Returns a human-readable label for the refund tier.
 */
export function refundTierLabel(diffHours: number): string {
  if (diffHours > 24) return "full";
  if (diffHours > 1) return "partial";
  return "none";
}
