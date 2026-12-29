"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Booking } from "./types";
import type { LoyaltyConfig } from "./rewardsConfig";
import { DEFAULT_LOYALTY_CONFIG } from "./rewardsConfig";
import {
  cycleNumber,
  cyclePosition,
  lastCompletedPosition,
  expiryFrom,
  voucherId,
  type IssuedVoucher,
} from "./rewards";

const VOUCHERS_KEY = "sparebay.vouchers.v1";
/** Demo customer — replaced by the auth user id when accounts are enabled. */
const CUSTOMER_KEY = "demo-driver";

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
    /* ignore */
  }
}

/**
 * Milestone voucher engine. Issues demo vouchers when the customer's
 * loyalty-cycle position crosses configured milestones — exactly once
 * per (cycle, milestone) pair, persisted in localStorage.
 *
 * Backend note: in production issuance happens server-side inside the
 * booking-completion transaction; this hook mirrors that contract.
 */
export function useRewards(
  bookings: Booking[],
  config: LoyaltyConfig = DEFAULT_LOYALTY_CONFIG
) {
  const [vouchers, setVouchers] = useState<IssuedVoucher[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const completedCount = bookings.filter((b) => b.status === "completed").length;
  const pos = cyclePosition(completedCount, config.cycleLength);
  const lastPos = lastCompletedPosition(completedCount, config.cycleLength);
  const cycle = cycleNumber(completedCount, config.cycleLength);

  useEffect(() => {
    const id = setTimeout(() => {
      setVouchers(load(VOUCHERS_KEY, []));
      setHydrated(true);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  // Issue vouchers for every milestone already reached in the current cycle.
  // Dedupe by (cycleNumber, milestoneKey) so re-renders/reloads never double-issue.
  useEffect(() => {
    if (!hydrated || !config.enabled || !config.vouchersEnabled) return;
    const id = setTimeout(() => {
      setVouchers((prev) => {
        const have = new Set(prev.map((v) => `${v.cycleNumber}:${v.milestoneKey}`));
        const now = new Date();
        const fresh: IssuedVoucher[] = config.milestones
          .filter((m) => m.cyclePosition <= lastPos && !have.has(`${cycle}:${m.key}`))
          .map((m) => ({
            id: voucherId(cycle, m.key, CUSTOMER_KEY),
            customerKey: CUSTOMER_KEY,
            milestoneKey: m.key,
            cycleNumber: cycle,
            brand: m.voucher.brand,
            value: m.voucher.value,
            currency: m.voucher.currency,
            expiryDate: expiryFrom(now, m.voucher.expiryDays),
            status: "active" as const,
            issuedAt: now.toISOString(),
            demo: m.voucher.demo,
          }));
        if (fresh.length === 0) return prev;
        const next = [...prev, ...fresh];
        save(VOUCHERS_KEY, next);
        return next;
      });
    }, 0);
    return () => clearTimeout(id);
  }, [hydrated, config, lastPos, cycle]);

  const redeemVoucher = useCallback((id: string) => {
    setVouchers((prev) => {
      const next = prev.map((v) =>
        v.id === id && v.status === "active" ? { ...v, status: "redeemed" as const } : v
      );
      save(VOUCHERS_KEY, next);
      return next;
    });
  }, []);

  const liveVouchers = useMemo(
    () =>
      vouchers.map((v) => ({
        ...v,
        status:
          v.status === "active" && v.expiryDate < new Date().toISOString().slice(0, 10)
            ? ("expired" as const)
            : v.status,
      })),
    [vouchers]
  );

  /** Milestone progress for the rewards UI: per-rule reached flag. */
  const milestoneStatus = useMemo(
    () =>
      config.milestones.map((m) => ({
        ...m,
        reached: m.cyclePosition <= lastPos,
        issuedVoucher: liveVouchers.find(
          (v) => v.milestoneKey === m.key && v.cycleNumber === cycle
        ),
      })),
    [config.milestones, lastPos, cycle, liveVouchers]
  );

  return {
    vouchers: liveVouchers,
    milestoneStatus,
    redeemVoucher,
    completedCount,
    cyclePosition: pos,
    cycleNumber: cycle,
    cycleProgress: pos / config.cycleLength,
    customerKey: CUSTOMER_KEY,
    hydrated,
  };
}

export type Rewards = ReturnType<typeof useRewards>;
