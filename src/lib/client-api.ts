"use client";

import { useEffect, useState } from "react";
import type { Booking } from "./types";

export type DisplayBooking = Booking & {
  apiOwnerId?: string;
  spaceTitle?: string;
  spaceAddress?: string;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  razorpayPaymentId?: string | null;
  settlementStatus?: string;
};

/** Map an API booking row (ISO timestamps, numeric strings) to the UI shape. */
export function mapApiBooking(b: Record<string, unknown>): DisplayBooking {
  const st = new Date(String(b.startTime));
  const en = new Date(String(b.endTime));
  const p = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const t = (d: Date) =>
    `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return {
    id: String(b.id),
    spaceId: String(b.spaceId),
    date: p(st),
    startTime: t(st),
    endTime: t(en),
    status: b.status as Booking["status"],
    subtotal: Number(b.customerTotal),
    ownerCharge: Number(b.ownerCharge ?? 0),
    markup: Number(b.markup ?? 0),
    loyaltyDiscount: Number(b.loyaltyDiscount ?? 0),
    ownerPayout: Number(b.ownerPayout),
    platformRevenue: Number(b.platformRevenue ?? 0),
    cyclePosition: (b.cyclePosition as number) ?? undefined,
    spaceTitle: b.spaceTitle ? String(b.spaceTitle) : undefined,
    spaceAddress: b.spaceAddress ? String(b.spaceAddress) : undefined,
    paymentStatus: (b.paymentStatus as string) ?? null,
    paymentMethod: (b.paymentMethod as string) ?? null,
    razorpayPaymentId: (b.razorpayPaymentId as string) ?? null,
    settlementStatus: (b.settlementStatus as string) ?? undefined,
    createdAt: String(b.createdAt),
    apiOwnerId: String(b.ownerId ?? ""),
  };
}

export interface PublicPlatformConfig {
  enabled: boolean;
  cycleLength?: number;
  discountSchedule?: Record<string, number>;
  markupRate?: number;
  loyaltyEnabled?: boolean;
  vouchersEnabled?: boolean;
  milestones?: {
    key: string;
    cyclePosition: number;
    label: string;
    voucher: { brand: string; value: number | null; currency: string; expiryDays: number; demo: boolean };
  }[];
}

let cached: Promise<PublicPlatformConfig> | null = null;

/** Fetch the public platform config once per session (module-cached). */
export function getPlatformConfig(): Promise<PublicPlatformConfig> {
  if (!cached) {
    cached = fetch("/api/config")
      .then((r) => r.json())
      .then((d) => (d.enabled ? d : { enabled: false }))
      .catch(() => ({ enabled: false }));
  }
  return cached;
}

/** React hook: { ready, dbEnabled, config } */
export function usePlatformMode() {
  const [state, setState] = useState<{ ready: boolean; dbEnabled: boolean; config: PublicPlatformConfig | null }>({
    ready: false,
    dbEnabled: false,
    config: null,
  });
  useEffect(() => {
    let alive = true;
    getPlatformConfig().then((config) => {
      if (alive) setState({ ready: true, dbEnabled: config.enabled === true, config });
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
