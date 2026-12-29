"use client";

import { useCallback, useEffect, useState } from "react";
import { mapApiBooking, type DisplayBooking } from "@/lib/client-api";

export interface DriverRewards {
  completedBookings?: number;
  completedCount?: number;
  nextDiscountRate?: number;
  vouchers?: unknown[];
  [key: string]: unknown;
}

/** Fetches the signed-in driver's bookings (customer view), rewards and sandbox flag. */
export function useDriverData() {
  const [bookings, setBookings] = useState<DisplayBooking[]>([]);
  const [rewards, setRewards] = useState<DriverRewards | null>(null);
  const [sandbox, setSandbox] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [b, r] = await Promise.all([
        fetch("/api/bookings?view=customer").then((x) => x.json()),
        fetch("/api/rewards").then((x) => x.json()),
      ]);
      if (b.error) throw new Error(b.error);
      setBookings((b.bookings ?? []).map(mapApiBooking));
      setSandbox(b.sandbox === true);
      setRewards(r.error ? null : r);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void reload(), 0);
    return () => clearTimeout(id);
  }, [reload]);

  return { bookings, rewards, sandbox, loading, error, reload };
}
