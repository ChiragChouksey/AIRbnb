/**
 * Loyalty & milestone reward configuration.
 *
 * In production this lives in the `loyalty_configs` table and is
 * editable from the admin panel. Everything here is data, not logic —
 * the engine in rewards.ts is config-driven.
 */

export interface VoucherReward {
  /** Display brand — DEMO vouchers are clearly labelled until real
   *  partnerships (Razorpay/Coupon APIs) are configured. */
  brand: string;
  /** Face value in INR, or null when the partner sets value at redeem time */
  value: number | null;
  currency: "INR";
  /** Days until the demo voucher expires after issuance */
  expiryDays: number;
  /** True = clearly labelled demo voucher, no real redemption */
  demo: true;
}

export interface MilestoneRule {
  key: string; // "25" | "50" | "75" | "100"
  /** Position within the loyalty cycle (1-based) at which this milestone completes */
  cyclePosition: number;
  label: string;
  voucher: VoucherReward;
}

export interface LoyaltyConfig {
  enabled: boolean;
  /** Number of completed bookings per loyalty cycle */
  cycleLength: number;
  /** Booking-count discount cycle: cycle position → discount rate (0..1) */
  discountByCyclePosition: Record<number, number>;
  /** Percentage-of-cycle gift milestones */
  milestones: MilestoneRule[];
  /** Master switch for voucher issuance */
  vouchersEnabled: boolean;
}

export const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
  enabled: true,
  cycleLength: 10,
  discountByCyclePosition: {
    4: 0.25,
    5: 0.25,
    9: 0.5,
    10: 0.5,
  },
  milestones: [
    {
      key: "25",
      cyclePosition: 3,
      label: "25% of cycle complete",
      voucher: { brand: "Demo Brew Co.", value: 100, currency: "INR", expiryDays: 30, demo: true },
    },
    {
      key: "50",
      cyclePosition: 5,
      label: "50% of cycle complete",
      voucher: { brand: "DemoFuel Stations", value: 150, currency: "INR", expiryDays: 30, demo: true },
    },
    {
      key: "75",
      cyclePosition: 8,
      label: "75% of cycle complete",
      voucher: { brand: "DemoRide Cabs", value: 200, currency: "INR", expiryDays: 30, demo: true },
    },
    {
      key: "100",
      cyclePosition: 10,
      label: "Cycle complete",
      voucher: { brand: "DemoStay Hotels", value: 300, currency: "INR", expiryDays: 30, demo: true },
    },
  ],
  vouchersEnabled: true,
};
