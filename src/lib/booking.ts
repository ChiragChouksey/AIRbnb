import { COMMISSION_RATE, type BookingDraft, type ParkingSpace } from "./types";

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function bookingHours(draft: BookingDraft): number | null {
  const start = new Date(`${draft.date}T${draft.startTime}`);
  const end = new Date(`${draft.date}T${draft.endTime}`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const hours = (end.getTime() - start.getTime()) / 3_600_000;
  return hours > 0 ? hours : null;
}

export interface Quote {
  hours: number;
  subtotal: number;
  commission: number;
  ownerPayout: number;
}

export function quoteBooking(space: ParkingSpace, draft: BookingDraft): Quote | null {
  const hours = bookingHours(draft);
  if (hours === null) return null;
  if (space.pricePerDay !== null && hours >= 6) {
    const days = Math.ceil(hours / 24);
    const subtotal = space.pricePerDay * days;
    const commission = round2(subtotal * COMMISSION_RATE);
    return { hours, subtotal, commission, ownerPayout: round2(subtotal - commission) };
  }
  const subtotal = round2(space.pricePerHour * hours);
  const commission = round2(subtotal * COMMISSION_RATE);
  return { hours, subtotal, commission, ownerPayout: round2(subtotal - commission) };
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
