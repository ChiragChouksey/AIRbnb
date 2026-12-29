import type { BookingDraft } from "./types";

/** Booking duration in hours, or null when the window is invalid. */
export function bookingHours(draft: BookingDraft): number | null {
  const start = new Date(`${draft.date}T${draft.startTime}`);
  const end = new Date(`${draft.date}T${draft.endTime}`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const hours = (end.getTime() - start.getTime()) / 3_600_000;
  return hours > 0 ? hours : null;
}
