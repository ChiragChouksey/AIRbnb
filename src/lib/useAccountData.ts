"use client";

import { useCallback, useEffect, useState } from "react";
import { mapApiBooking, type DisplayBooking } from "@/lib/client-api";

export interface AccountProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  activeMode?: string;
  onboarded?: boolean;
  fullName: string | null;
  phone: string | null;
  memberSince: string | null;
  emailVerified: boolean;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

/** Shared account data for driver & owner profile/notifications pages. */
export function useAccountData() {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [p, n] = await Promise.all([
        fetch("/api/profile").then((r) => r.json()),
        fetch("/api/notifications").then((r) => r.json()),
      ]);
      if (p.error) throw new Error(p.error);
      setProfile(p);
      setNotifications(n.notifications ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  const markAllRead = useCallback(async () => {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    setNotifications((ns) => ns.map((n) => ({ ...n, read: true })));
  }, []);

  const markRead = useCallback(async (id: string) => {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [id] }),
    });
    setNotifications((ns) => ns.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  return { profile, notifications, error, loading, reload: load, markAllRead, markRead };
}

export function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export const BOOKING_STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-blue-500/15 text-blue-600",
  pending: "bg-amber-500/15 text-amber-700",
  completed: "bg-free/15 text-free",
  cancelled: "bg-red-500/15 text-red-600",
};

export const PAYMENT_STATUS_STYLE: Record<string, string> = {
  captured: "bg-free/15 text-free",
  authorized: "bg-blue-500/15 text-blue-600",
  created: "bg-amber-500/15 text-amber-700",
  failed: "bg-red-500/15 text-red-600",
  refunded: "bg-ink/10 text-ink/60",
};

export { mapApiBooking };
export type { DisplayBooking };
