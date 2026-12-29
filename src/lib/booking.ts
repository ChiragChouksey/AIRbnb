import { bookingHours } from "./booking-hours";
import { buildPriceBreakdown, round2, type PriceBreakdown } from "./pricing";
import type { BookingDraft, ParkingSpace } from "./types";

export { bookingHours, round2 };
export type { PriceBreakdown };

export type Quote = PriceBreakdown;

/**
 * Price a booking draft. `loyaltyDiscountRate` (0..1) comes from the
 * rewards engine — pass 0 when rewards are disabled or unavailable.
 */
export function quoteBooking(
  space: ParkingSpace,
  draft: BookingDraft,
  loyaltyDiscountRate = 0
): Quote | null {
  const hours = bookingHours(draft);
  if (hours === null) return null;

  const useDaily = space.pricePerDay !== null && hours >= 6;
  return buildPriceBreakdown({
    ownerUnitPrice: useDaily ? space.pricePerDay! : space.pricePerHour,
    hours,
    useDaily,
    dailyPrice: useDaily ? space.pricePerDay : null,
    loyaltyDiscountRate,
  });
}

/** True when two bookings on the same date overlap in time. */
export function bookingsOverlap(
  a: Pick<BookingDraft, "date" | "startTime" | "endTime">,
  b: Pick<BookingDraft, "date" | "startTime" | "endTime">
) {
  if (a.date !== b.date) return false;
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

export function spaceById(id: string, spaces: ParkingSpace[]) {
  return spaces.find((s) => s.id === id) ?? null;
}
