"use client";

import { useCallback, useEffect, useState } from "react";
import { mapApiBooking, type DisplayBooking } from "@/lib/client-api";
import type { ParkingSpace } from "@/lib/types";

export interface OwnerStats {
  spaces: ParkingSpace[];
  bookings: DisplayBooking[];
  stats: { totalBookings: number; completed: number; pending: number; revenue: number };
  daily: { day: string; total: number }[];
  commissions: { id?: string; [key: string]: unknown }[];
}

export interface OwnerReview {
  id: string;
  spaceId: string;
  spaceTitle: string;
  authorName: string;
  rating: number;
  text: string;
  hidden: boolean;
  createdAt: string;
}

export interface OwnerSettlement {
  id: string;
  bookingId: string;
  amount: string;
  status: string;
  reference: string | null;
  settledAt: string | null;
  notes: string | null;
  createdAt: string;
  spaceTitle: string;
  bookingStatus: string;
  customerTotal: string;
  ownerPayout: string;
  startTime: string;
  endTime: string;
}

/** Fetches the owner's spaces, bookings, earnings series and aggregates. */
export function useOwnerData() {
  const [data, setData] = useState<OwnerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const r = await fetch("/api/owner/stats");
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Failed to load");
      setData({
        spaces: d.spaces ?? [],
        bookings: (d.bookings ?? []).map(mapApiBooking),
        stats: d.stats ?? { totalBookings: 0, completed: 0, pending: 0, revenue: 0 },
        daily: d.daily ?? [],
        commissions: d.commissions ?? [],
      });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void reload(), 0);
    return () => clearTimeout(id);
  }, [reload]);

  return { data, loading, error, reload };
}

export function useOwnerReviews() {
  const [reviews, setReviews] = useState<OwnerReview[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const r = await fetch("/api/owner/reviews");
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Failed to load");
      setReviews(d.reviews ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void reload(), 0);
    return () => clearTimeout(id);
  }, [reload]);

  return { reviews, error, reload };
}

export function useOwnerSettlements() {
  const [settlements, setSettlements] = useState<OwnerSettlement[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const r = await fetch("/api/owner/settlements");
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Failed to load");
      setSettlements(d.settlements ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void reload(), 0);
    return () => clearTimeout(id);
  }, [reload]);

  return { settlements, error, reload };
}
