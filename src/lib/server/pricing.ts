import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { loyaltyProfiles } from "@/db/schema";
import { getPlatformConfig } from "./config";
import { OWNER_SHARE } from "@/lib/pricing";

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export interface ServerQuote {
  hours: number;
  ownerCharge: number;
  markup: number;
  grossCustomerPrice: number;
  loyaltyDiscount: number;
  customerPays: number;
  ownerPayout: number;
  platformRevenue: number;
  discountRate: number;
}

/** Position within the loyalty cycle for the NEXT booking (1-based). */
export function nextCyclePosition(completedCount: number, cycleLength: number) {
  return ((completedCount % cycleLength) + cycleLength) % cycleLength + 1;
}

export async function discountRateForNextBooking(customerId: string): Promise<number> {
  const cfg = await getPlatformConfig();
  if (!cfg.enabled) return 0;
  const db = getDb();
  const [p] = await db.select().from(loyaltyProfiles).where(eq(loyaltyProfiles.userId, customerId)).limit(1);
  const completed = p?.completedBookings ?? 0;
  const pos = nextCyclePosition(completed, cfg.cycleLength);
  return cfg.discountSchedule[String(pos)] ?? 0;
}

/**
 * Server-authoritative price for a booking. The client's quote is only a
 * preview — this is what gets persisted.
 */
export async function quoteForBooking(opts: {
  pricePerHour: number;
  pricePerDay: number | null;
  hours: number;
  customerId: string;
}): Promise<ServerQuote> {
  const cfg = await getPlatformConfig();
  const useDaily = opts.pricePerDay !== null && opts.hours >= 6;
  const ownerCharge = useDaily
    ? round2(opts.pricePerDay! * Math.max(1, Math.ceil(opts.hours / 24)))
    : round2(opts.pricePerHour * opts.hours);
  const markup = round2(ownerCharge * cfg.markupRate);
  const gross = round2(ownerCharge + markup);
  const rate = await discountRateForNextBooking(opts.customerId);
  const loyaltyDiscount = cfg.enabled ? round2(gross * rate) : 0;
  const customerPays = round2(gross - loyaltyDiscount);
  // Post-discount 80/20 split — owner allocation shrinks with discounts.
  const ownerPayout = round2(customerPays * OWNER_SHARE);
  return {
    hours: opts.hours,
    ownerCharge,
    markup,
    grossCustomerPrice: gross,
    loyaltyDiscount,
    customerPays,
    ownerPayout,
    platformRevenue: round2(customerPays - ownerPayout),
    discountRate: rate,
  };
}
