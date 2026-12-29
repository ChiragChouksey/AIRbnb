import { describe, it, expect } from "vitest";
import { buildPriceBreakdown, round2, OWNER_SHARE } from "./pricing";
import { DEFAULT_LOYALTY_CONFIG } from "./rewardsConfig";
import {
  cyclePosition,
  cycleNumber,
  discountRateForNextBooking,
  bookingsUntilNextDiscount,
  newlyReachedMilestones,
} from "./rewards";

const base = { ownerUnitPrice: 60, hours: 1, useDaily: false, dailyPrice: null };

describe("pricing — 80/20 post-discount split", () => {
  it("full price: ₹75 → owner ₹60, platform ₹15", () => {
    const b = buildPriceBreakdown({ ...base, loyaltyDiscountRate: 0 });
    expect(b.ownerCharge).toBe(60);
    expect(b.markup).toBe(15);
    expect(b.grossCustomerPrice).toBe(75);
    expect(b.customerPays).toBe(75);
    expect(b.ownerPayout).toBe(60);
    expect(b.platformRevenue).toBe(15);
  });

  it("25% discount: ₹75 → pays ₹56.25 → owner ₹45, platform ₹11.25", () => {
    const b = buildPriceBreakdown({ ...base, loyaltyDiscountRate: 0.25 });
    expect(b.loyaltyDiscount).toBe(18.75);
    expect(b.customerPays).toBe(56.25);
    expect(b.ownerPayout).toBe(45);
    expect(b.platformRevenue).toBe(11.25);
  });

  it("50% discount: ₹75 → pays ₹37.50 → owner ₹30, platform ₹7.50", () => {
    const b = buildPriceBreakdown({ ...base, loyaltyDiscountRate: 0.5 });
    expect(b.loyaltyDiscount).toBe(37.5);
    expect(b.customerPays).toBe(37.5);
    expect(b.ownerPayout).toBe(30);
    expect(b.platformRevenue).toBe(7.5);
  });

  it("parts always reconcile to the paise", () => {
    for (const rate of [0, 0.1, 0.25, 0.33, 0.5, 0.9]) {
      const b = buildPriceBreakdown({ ...base, hours: 3, loyaltyDiscountRate: rate });
      expect(round2(b.ownerPayout + b.platformRevenue)).toBe(b.customerPays);
      expect(round2(b.ownerCharge + b.markup - b.loyaltyDiscount)).toBe(b.customerPays);
    }
  });

  it("owner share is exactly 80% of collected amount", () => {
    const b = buildPriceBreakdown({ ...base, loyaltyDiscountRate: 0.25 });
    expect(b.ownerPayout).toBe(round2(b.customerPays * OWNER_SHARE));
  });
});

describe("loyalty cycle", () => {
  const cfg = DEFAULT_LOYALTY_CONFIG;

  it("positions 1–10 map to the spec schedule", () => {
    const expected = [0, 0, 0, 0.25, 0.25, 0, 0, 0, 0.5, 0.5];
    for (let completed = 0; completed < 10; completed++) {
      expect(discountRateForNextBooking(completed, cfg)).toBe(expected[completed]);
    }
  });

  it("cycle restarts after 10", () => {
    expect(discountRateForNextBooking(10, cfg)).toBe(0); // position 1 of cycle 2
    expect(discountRateForNextBooking(13, cfg)).toBe(0.25); // position 4 of cycle 2
    expect(cycleNumber(10, 10)).toBe(2);
    expect(cyclePosition(10, 10)).toBe(1);
  });

  it("disabled config yields zero discount", () => {
    expect(discountRateForNextBooking(3, { ...cfg, enabled: false })).toBe(0);
  });

  it("counts down to next discount", () => {
    expect(bookingsUntilNextDiscount(0, cfg)).toBe(4);
    expect(bookingsUntilNextDiscount(3, cfg)).toBe(1);
    expect(bookingsUntilNextDiscount(9, cfg)).toBe(1); // position 10 → 50% off
  });
});

describe("milestones", () => {
  const cfg = DEFAULT_LOYALTY_CONFIG;

  it("issues each milestone exactly once per cycle", () => {
    // crossing position 3 issues the 25% milestone once
    const first = newlyReachedMilestones(2, 3, cfg);
    expect(first.map((m) => m.key)).toContain("25");
    const again = newlyReachedMilestones(3, 4, cfg);
    expect(again.map((m) => m.key)).not.toContain("25");
  });
});
