/**
 * Central pricing configuration — the single source of truth for how a
 * parking booking is priced. In production these values come from the
 * `platform_config` table; never hardcode rates in components.
 */
export const PRICING_CONFIG = {
  /** SpareBay markup on the owner's base parking charge (customer-facing uplift) */
  markupRate: 0.25,
  currency: "INR",
} as const;

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export interface PriceBreakdown {
  hours: number;
  /** Owner's base parking charge (pre-markup) */
  ownerCharge: number;
  /** SpareBay platform markup added on top of owner charge */
  markup: number;
  /** Customer-facing price before loyalty discount */
  grossCustomerPrice: number;
  /** Loyalty discount amount applied to the gross price */
  loyaltyDiscount: number;
  /** What the customer actually pays */
  customerPays: number;
  /** Owner allocation — 80% of the amount actually collected */
  ownerPayout: number;
  /** SpareBay allocation — 20% of the amount actually collected */
  platformRevenue: number;
  /** Discount rate applied (0–1) for display */
  discountRate: number;
}

/** Post-collection split: 80% owner / 20% platform. */
export const OWNER_SHARE = 0.8;
export const PLATFORM_SHARE = 0.2;

/**
 * Build the full pricing breakdown for a booking.
 *
 * Model (per product spec):
 *   ownerCharge   = owner's base price × hours (or daily rate)
 *   markup        = ownerCharge × markupRate          (25% on base)
 *   gross         = ownerCharge + markup              (customer-facing price)
 *   discount      = gross × loyaltyDiscountRate       (off the full price)
 *   customerPays  = gross − discount
 *   ownerPayout   = customerPays × 80%                (post-discount split)
 *   platformRev   = customerPays × 20%
 *
 * Rounding: discounts round to paise; the 80/20 split rounds owner first and
 * gives the remainder to the platform so the parts always reconcile exactly.
 */
export function buildPriceBreakdown(opts: {
  ownerUnitPrice: number; // ₹/hr or ₹/day depending on `useDaily`
  hours: number;
  useDaily: boolean;
  dailyPrice: number | null;
  loyaltyDiscountRate: number; // 0..1
}): PriceBreakdown {
  const { ownerUnitPrice, hours, useDaily, dailyPrice, loyaltyDiscountRate } = opts;
  const ownerCharge = useDaily && dailyPrice !== null
    ? round2(dailyPrice * Math.max(1, Math.ceil(hours / 24)))
    : round2(ownerUnitPrice * hours);

  const markup = round2(ownerCharge * PRICING_CONFIG.markupRate);
  const grossCustomerPrice = round2(ownerCharge + markup);
  const loyaltyDiscount = round2(grossCustomerPrice * loyaltyDiscountRate);
  const customerPays = round2(grossCustomerPrice - loyaltyDiscount);
  const ownerPayout = round2(customerPays * OWNER_SHARE);
  const platformRevenue = round2(customerPays - ownerPayout);

  return {
    hours,
    ownerCharge,
    markup,
    grossCustomerPrice,
    loyaltyDiscount,
    customerPays,
    ownerPayout,
    platformRevenue,
    discountRate: loyaltyDiscountRate,
  };
}
