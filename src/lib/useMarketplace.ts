"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SEED_SPACES, OCCUPIED_BAY_INDICES } from "@/lib/data";
import type { Booking, BookingDraft, ParkingSpace } from "@/lib/types";
import { bookingsOverlap, quoteBooking, round2 } from "@/lib/booking";
import type { LoyaltyConfig } from "./rewardsConfig";
import { DEFAULT_LOYALTY_CONFIG } from "./rewardsConfig";
import { cyclePosition, discountRateForNextBooking } from "./rewards";

const BOOKINGS_KEY = "sparebay.bookings.v1";
const LISTINGS_KEY = "sparebay.listings.v1";
export const REWARDS_CONFIG_KEY = "sparebay.rewards.config.v1";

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

/** Migrate bookings saved before the markup/loyalty pricing model. */
function normalizeBooking(b: Partial<Booking> & { id: string }): Booking {
  const subtotal = b.subtotal ?? 0;
  // Legacy bookings stored subtotal = owner charge + 10% commission.
  const ownerCharge = b.ownerCharge ?? Math.round((subtotal / 1.1) * 100) / 100;
  const markup = b.markup ?? Math.round((subtotal - ownerCharge) * 100) / 100;
  const loyaltyDiscount = b.loyaltyDiscount ?? 0;
  return {
    spaceId: "",
    date: "",
    startTime: "00:00",
    endTime: "01:00",
    status: "confirmed",
    createdAt: new Date(0).toISOString(),
    ...b,
    subtotal,
    ownerCharge,
    markup,
    loyaltyDiscount,
    ownerPayout: b.ownerPayout ?? round2(subtotal * 0.8),
    platformRevenue: b.platformRevenue ?? round2(subtotal * 0.2),
  } as Booking;
}

export function useMarketplace() {
  const [customSpaces, setCustomSpaces] = useState<ParkingSpace[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);
  const [configOverride, setConfigOverride] = useState<Partial<LoyaltyConfig> | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const loyaltyConfig = useMemo<LoyaltyConfig>(
    () => ({ ...DEFAULT_LOYALTY_CONFIG, ...(configOverride ?? {}) }),
    [configOverride]
  );

  useEffect(() => {
    // Defer hydration reads so SSR markup matches the first client render.
    const id = setTimeout(() => {
      setCustomSpaces(load(LISTINGS_KEY, []));
      setBookings(load<Booking[]>(BOOKINGS_KEY, []).map(normalizeBooking));
      setConfigOverride(load(REWARDS_CONFIG_KEY, null));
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

  /* ---------- Loyalty state (demo single customer) ---------- */

  const completedBookings = useMemo(
    () => bookings.filter((b) => b.status === "completed"),
    [bookings]
  );
  const completedCount = completedBookings.length;
  const nextDiscountRate = discountRateForNextBooking(completedCount, loyaltyConfig);
  const currentCyclePos = cyclePosition(completedCount, loyaltyConfig.cycleLength);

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
      const quote = quoteBooking(space, draft, nextDiscountRate);
      if (!quote || hasConflict(draft)) return null;
      const booking: Booking = {
        id: `bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        ...draft,
        status: "confirmed",
        subtotal: quote.customerPays,
        ownerCharge: quote.ownerCharge,
        markup: quote.markup,
        loyaltyDiscount: quote.loyaltyDiscount,
        ownerPayout: quote.ownerPayout,
        platformRevenue: quote.platformRevenue,
        cyclePosition: cyclePosition(completedCount + 1, loyaltyConfig.cycleLength),
        createdAt: new Date().toISOString(),
      };
      setBookings((prev) => {
        const next = [...prev, booking];
        save(BOOKINGS_KEY, next);
        return next;
      });
      return booking;
    },
    [hasConflict, nextDiscountRate, completedCount, loyaltyConfig.cycleLength]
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
    selectedSpaceId,
    selectSpace,
    addSpace,
    updateSpace,
    createBooking,
    cancelBooking,
    updateBookingStatus,
    bookingsForSpace,
    // Loyalty surface
    completedCount,
    nextDiscountRate,
    currentCyclePos,
    loyaltyConfig,
    hydrated,
    // Backend hook point: swap localStorage reads for DB queries here once
    // DATABASE_URL + auth are configured.
  };
}

export type Marketplace = ReturnType<typeof useMarketplace>;
