"use client";

import { useMemo, useState } from "react";
import { useOwnerData } from "@/lib/useOwnerData";
import { BOOKING_STATUS_STYLE, PAYMENT_STATUS_STYLE, fmtDateTime } from "@/lib/useAccountData";
import { usePlatformMode } from "@/lib/client-api";
import { useMarketplace } from "@/lib/useMarketplace";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
] as const;

export function OwnerBookings() {
  const platform = usePlatformMode();
  if (!platform.ready) return <p className="font-extrabold text-ink/60">Loading…</p>;
  if (!platform.dbEnabled) return <OwnerBookingsDemo />;
  return <OwnerBookingsLive />;
}

function OwnerBookingsLive() {
  const { data, loading, error, reload } = useOwnerData();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const bookings = useMemo(() => data?.bookings ?? [], [data]);
  const filtered = useMemo(
    () => (filter === "all" ? bookings : bookings.filter((b) => b.status === filter)),
    [bookings, filter]
  );
  const spaceName = (id: string) => data?.spaces.find((s) => s.id === id)?.title ?? id;

  async function act(id: string, action: "complete" | "cancel") {
    setBusyId(id);
    await fetch(`/api/bookings/${id}/${action}`, { method: "POST" });
    setBusyId(null);
    void reload();
  }

  if (loading) return <p className="font-extrabold text-ink/60">Loading bookings…</p>;
  if (error) return <p className="font-bold text-red-500">{error}</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${filter === f.id ? "bg-ink text-card" : "border border-line bg-card text-ink/60 hover:border-brand/50"}`}>
            {f.label}
          </button>
        ))}
        <span className="ml-auto text-xs font-semibold text-ink/60">{filtered.length} booking{filtered.length === 1 ? "" : "s"}</span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
          <p className="text-3xl">🗓️</p>
          <p className="mt-2 font-bold">No booking requests</p>
          <p className="mt-1 text-sm text-ink/60">When drivers book your spaces, requests appear here.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((b) => (
            <li key={b.id} className="rounded-xl border border-line bg-card">
              <button onClick={() => setOpenId(openId === b.id ? null : b.id)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{spaceName(b.spaceId)} <span className="ml-1 font-mono text-[10px] text-ink/50">#{b.id.slice(0, 8).toUpperCase()}</span></p>
                  <p className="text-xs text-ink/60">{b.date} {b.startTime}–{b.endTime} · booked {fmtDateTime(b.createdAt)}</p>
                </div>
                {b.loyaltyDiscount > 0 && <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-extrabold text-brand">customer got −₹{b.loyaltyDiscount}</span>}
                <span className="text-sm font-extrabold text-free">+₹{b.ownerPayout}</span>
                {b.paymentStatus && (
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${PAYMENT_STATUS_STYLE[b.paymentStatus] ?? "bg-ink/10"}`}>{b.paymentStatus}</span>
                )}
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${BOOKING_STATUS_STYLE[b.status] ?? "bg-ink/10"}`}>{b.status}</span>
              </button>
              {openId === b.id && (
                <div className="border-t border-line/60 px-4 py-3">
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-3">
                    <div><dt className="text-ink/60">Customer paid</dt><dd className="font-bold">₹{b.subtotal}</dd></div>
                    <div><dt className="text-ink/60">Your allocation (80%)</dt><dd className="font-extrabold text-free">₹{b.ownerPayout}</dd></div>
                    <div><dt className="text-ink/60">SpareBay (20%)</dt><dd className="font-bold">₹{b.platformRevenue}</dd></div>
                    <div><dt className="text-ink/60">Loyalty discount</dt><dd className="font-bold">−₹{b.loyaltyDiscount}</dd></div>
                    <div><dt className="text-ink/60">Payment</dt><dd className="font-bold capitalize">{b.paymentStatus ?? "pending"}</dd></div>
                    <div><dt className="text-ink/60">Txn ID</dt><dd className="font-mono font-bold">{b.razorpayPaymentId ?? "—"}</dd></div>
                  </dl>
                  <div className="mt-3 flex gap-2">
                    {b.status === "confirmed" && (
                      <button disabled={busyId === b.id} onClick={() => act(b.id, "complete")} className="rounded-lg bg-free/15 px-4 py-2 text-xs font-extrabold text-free hover:bg-free/25 disabled:opacity-50">
                        Mark complete
                      </button>
                    )}
                    {(b.status === "pending" || b.status === "confirmed") && (
                      <button disabled={busyId === b.id} onClick={() => act(b.id, "cancel")} className="rounded-lg bg-red-500/10 px-4 py-2 text-xs font-extrabold text-red-600 hover:bg-red-500/20 disabled:opacity-50">
                        Decline / cancel
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OwnerBookingsDemo() {
  const mk = useMarketplace();
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-700">
        Demo mode — booking requests made in this browser appear here.
      </p>
      {mk.bookings.length === 0 ? (
        <p className="text-sm text-ink/60">No bookings yet.</p>
      ) : (
        <ul className="space-y-2">
          {[...mk.bookings].reverse().map((b) => (
            <li key={b.id} className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3 text-sm">
              <span className="font-bold">{mk.spaces.find((s) => s.id === b.spaceId)?.title ?? b.spaceId}</span>
              <span className="text-ink/60">{b.date} {b.startTime}–{b.endTime}</span>
              <span className="font-extrabold text-free">+₹{b.ownerPayout}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${BOOKING_STATUS_STYLE[b.status]}`}>{b.status}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
