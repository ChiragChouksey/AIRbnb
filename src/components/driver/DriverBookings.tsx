"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useDriverData } from "@/lib/useDriverData";
import { useAccountData, type DisplayBooking } from "@/lib/useAccountData";
import { useMarketplace } from "@/lib/useMarketplace";
import { usePlatformMode } from "@/lib/client-api";
import { BookingRow, ReceiptModal } from "./BookingsShared";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
] as const;

export function DriverBookings() {
  const platform = usePlatformMode();
  if (!platform.ready) return <p className="font-extrabold text-ink/60">Loading…</p>;
  if (!platform.dbEnabled) return <DriverBookingsDemo />;
  return <DriverBookingsLive />;
}

function DriverBookingsLive() {
  const { bookings, loading, error } = useDriverData();
  const { profile } = useAccountData();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [receiptFor, setReceiptFor] = useState<DisplayBooking | null>(null);

  const filtered = useMemo(() => {
    if (filter === "upcoming") return bookings.filter((b) => b.status === "confirmed" || b.status === "pending");
    if (filter === "completed") return bookings.filter((b) => b.status === "completed");
    if (filter === "cancelled") return bookings.filter((b) => b.status === "cancelled");
    return bookings;
  }, [bookings, filter]);

  if (loading) return <p className="font-extrabold text-ink/60">Loading bookings…</p>;
  if (error) return <p className="font-bold text-red-500">{error}</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
              filter === f.id ? "bg-ink text-card" : "border border-line bg-card text-ink/60 hover:border-brand/50"
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-auto text-xs font-semibold text-ink/60">{filtered.length} booking{filtered.length === 1 ? "" : "s"}</span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
          <p className="text-3xl">🗓️</p>
          <p className="mt-2 font-bold">No bookings here yet</p>
          <Link href="/driver/explore" className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">Explore parking</Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((b) => (
            <BookingRow
              key={b.id}
              b={b}
              open={openId === b.id}
              onToggle={() => setOpenId(openId === b.id ? null : b.id)}
              onReceipt={() => setReceiptFor(b)}
            />
          ))}
        </ul>
      )}

      {receiptFor && profile && <ReceiptModal booking={receiptFor} profile={profile} onClose={() => setReceiptFor(null)} />}
    </div>
  );
}

function DriverBookingsDemo() {
  const { bookings, cancelBooking, updateBookingStatus } = useMarketplace();
  const mine = bookings.filter((b) => b.status !== "pending");
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-700">
        Demo mode — these bookings live in this browser only.
      </p>
      {mine.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
          <p className="font-bold">No bookings yet</p>
          <Link href="/driver/explore" className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">Explore parking</Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {mine.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-card px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{b.spaceId}</p>
                <p className="text-xs text-ink/60">{b.date} {b.startTime}–{b.endTime}</p>
              </div>
              <span className="text-sm font-extrabold">₹{b.subtotal}</span>
              <span className="rounded-full bg-free/15 px-2.5 py-0.5 text-[11px] font-extrabold capitalize text-free">{b.status}</span>
              {b.status === "confirmed" && (
                <button onClick={() => updateBookingStatus(b.id, "completed")} className="text-xs font-bold text-free hover:underline">Complete</button>
              )}
              {b.status !== "cancelled" && b.status !== "completed" && (
                <button onClick={() => cancelBooking(b.id)} className="text-xs font-bold text-brand hover:underline">Cancel</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
