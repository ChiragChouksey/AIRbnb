"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SEED_SPACES, OCCUPIED_BAY_INDICES } from "@/lib/data";
import type { Booking, BookingDraft, ParkingSpace } from "@/lib/types";
import { bookingsOverlap, quoteBooking } from "@/lib/booking";

const BOOKINGS_KEY = "sparebay.bookings.v1";
const LISTINGS_KEY = "sparebay.listings.v1";

function load<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — session-only state */
  }
}

export function useMarketplace() {
  const [customSpaces, setCustomSpaces] = useState<ParkingSpace[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Defer hydration reads so SSR markup matches the first client render.
    const id = setTimeout(() => {
      setCustomSpaces(load(LISTINGS_KEY, []));
      setBookings(load(BOOKINGS_KEY, []));
      setHydrated(true);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const spaces = useMemo(() => {
    const all = [...SEED_SPACES, ...customSpaces];
    return all.map((s) => ({
      ...s,
      available:
        s.available &&
        !(s.bayIndex !== undefined && OCCUPIED_BAY_INDICES.has(s.bayIndex)),
    }));
  }, [customSpaces]);

  const selectSpace = useCallback(
    (id: string | null) => setSelectedSpaceId(id),
    []
  );

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.id === selectedSpaceId) ?? null,
    [spaces, selectedSpaceId]
  );

  const addSpace = useCallback((space: ParkingSpace) => {
    setCustomSpaces((prev) => {
      const next = [...prev, space];
      save(LISTINGS_KEY, next);
      return next;
    });
  }, []);

  const updateSpace = useCallback((id: string, patch: Partial<ParkingSpace>) => {
    setCustomSpaces((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
      save(LISTINGS_KEY, next);
      return next;
    });
  }, []);

  const cancelBooking = useCallback((id: string) => {
    setBookings((prev) => {
      const next = prev.map((b) =>
        b.id === id ? { ...b, status: "cancelled" as const } : b
      );
      save(BOOKINGS_KEY, next);
      return next;
    });
  }, []);

  /** Conflicts against active (non-cancelled) bookings for the same space. */
  const hasConflict = useCallback(
    (draft: BookingDraft) =>
      bookings.some(
        (b) =>
          b.spaceId === draft.spaceId &&
          b.status !== "cancelled" &&
          bookingsOverlap(b, draft)
      ),
    [bookings]
  );

  const createBooking = useCallback(
    (space: ParkingSpace, draft: BookingDraft): Booking | null => {
      const quote = quoteBooking(space, draft);
      if (!quote || hasConflict(draft)) return null;
      const booking: Booking = {
        id: `bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        ...draft,
        status: "confirmed",
        ...quote,
        createdAt: new Date().toISOString(),
      };
      setBookings((prev) => {
        const next = [...prev, booking];
        save(BOOKINGS_KEY, next);
        return next;
      });
      return booking;
    },
    [hasConflict]
  );

  const updateBookingStatus = useCallback(
    (id: string, status: Booking["status"]) => {
      setBookings((prev) => {
        const next = prev.map((b) => (b.id === id ? { ...b, status } : b));
        save(BOOKINGS_KEY, next);
        return next;
      });
    },
    []
  );

  const bookingsForSpace = useCallback(
    (spaceId: string) =>
      bookings.filter(
        (b) => b.spaceId === spaceId && b.status !== "cancelled"
      ),
    [bookings]
  );

  return {
    spaces,
    bookings,
    selectedSpace,
    selectSpace,
    addSpace,
    updateSpace,
    createBooking,
    cancelBooking,
    updateBookingStatus,
    bookingsForSpace,
    hydrated,
    // Phase-2 hook point: swap localStorage reads for Supabase queries here.
    // Auth + row-level security land with the Supabase integration.
  };
}

export type Marketplace = ReturnType<typeof useMarketplace>;
