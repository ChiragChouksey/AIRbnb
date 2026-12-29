import type { LoyaltyConfig, MilestoneRule } from "./rewardsConfig";

/**
 * Loyalty engine — pure functions, safe to run on the client (demo) or
 * server (API route / DB function). Never trust client-side
 * discount claims in production; mirror these rules server-side.
 */

/** Position within the current loyalty cycle (1..cycleLength). */
export function cyclePosition(completedCount: number, cycleLength: number) {
  return ((completedCount % cycleLength) + cycleLength) % cycleLength + 1;
}

/**
 * Position occupied by the MOST RECENT completed booking
 * (0 when nothing has been completed yet).
 */
export function lastCompletedPosition(completedCount: number, cycleLength: number) {
  if (completedCount <= 0) return 0;
  return ((completedCount - 1) % cycleLength) + 1;
}

/** Which cycle number the customer is on (1-based). */
export function cycleNumber(completedCount: number, cycleLength: number) {
  return Math.floor(completedCount / cycleLength) + 1;
}

/**
 * Discount rate for the customer's NEXT booking.
 * The Nth completed booking receives the discount mapped to cycle position N.
 */
export function discountRateForNextBooking(
  completedCount: number,
  config: LoyaltyConfig
): number {
  if (!config.enabled) return 0;
  const nextPosition = cyclePosition(completedCount, config.cycleLength);
  return config.discountByCyclePosition[nextPosition] ?? 0;
}

/** Human label for the current discount, e.g. "25%". */
export function discountLabel(rate: number) {
  return `${Math.round(rate * 100)}%`;
}

/** Bookings remaining until the next non-zero discount position. */
export function bookingsUntilNextDiscount(
  completedCount: number,
  config: LoyaltyConfig
): number {
  const len = config.cycleLength;
  for (let k = 1; k <= len; k++) {
    // booking #(completedCount + k) occupies position of (completedCount + k - 1) completed
    const pos = cyclePosition(completedCount + k - 1, len);
    if ((config.discountByCyclePosition[pos] ?? 0) > 0) return k;
  }
  return len;
}

/** Progress through the current cycle, 0..1. */
export function cycleProgress(completedCount: number, cycleLength: number) {
  return ((completedCount % cycleLength) + cycleLength) % cycleLength / cycleLength;
}

/* ---------------- Milestones & vouchers ---------------- */

export interface IssuedVoucher {
  id: string;
  customerKey: string;
  milestoneKey: string;
  cycleNumber: number;
  brand: string;
  value: number | null;
  currency: string;
  expiryDate: string; // ISO date
  status: "active" | "redeemed" | "expired";
  issuedAt: string;
  demo: boolean;
}

/** Milestones the customer has completed at `completedCount`. */
export function reachedMilestones(
  completedCount: number,
  config: LoyaltyConfig
): MilestoneRule[] {
  const pos = lastCompletedPosition(completedCount, config.cycleLength);
  return config.milestones.filter((m) => m.cyclePosition <= pos);
}

/**
 * Milestones newly crossed by the latest completion — used to issue
 * vouchers exactly once. Dedupe is by (cycleNumber, milestoneKey).
 */
export function newlyReachedMilestones(
  previousCompletedCount: number,
  newCompletedCount: number,
  config: LoyaltyConfig
): MilestoneRule[] {
  const before = new Set(
    reachedMilestones(previousCompletedCount, config).map((m) => m.key)
  );
  return reachedMilestones(newCompletedCount, config).filter(
    (m) => !before.has(m.key)
  );
}

/** Deterministic-ish voucher id (demo). */
export function voucherId(cycle: number, milestoneKey: string, customerKey: string) {
  return `VCH-${cycle}-${milestoneKey}-${customerKey.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}`;
}

export function expiryFrom(now: Date, days: number) {
  const d = new Date(now.getTime() + days * 864e5);
  return d.toISOString().slice(0, 10);
}
