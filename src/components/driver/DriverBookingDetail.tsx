"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDriverData } from "@/lib/useDriverData";
import { useAccountData, BOOKING_STATUS_STYLE, PAYMENT_STATUS_STYLE, fmtDateTime } from "@/lib/useAccountData";
import { usePlatformMode } from "@/lib/client-api";
import { ReceiptModal, bookingRef } from "./BookingsShared";

export function DriverBookingDetail() {
  const platform = usePlatformMode();
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { bookings, loading, error, reload } = useDriverData();
  const { profile } = useAccountData();
  const [receipt, setReceipt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const booking = bookings.find((b) => b.id === id) ?? null;

  useEffect(() => {
    if (!platform.ready) return;
    if (!platform.dbEnabled) return;
    // bookings load via hook; nothing extra needed
  }, [platform.ready, platform.dbEnabled]);

  if (!platform.ready || loading) return <p className="font-extrabold text-ink/60">Loading booking…</p>;
  if (!platform.dbEnabled) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
        <p className="font-bold">Demo mode</p>
        <p className="mt-1 text-sm text-ink/60">Booking details from the live database appear once accounts are configured.</p>
        <Link href="/driver/bookings" className="mt-4 inline-block rounded-lg border border-line px-4 py-2 text-sm font-bold">← My bookings</Link>
      </div>
    );
  }
  if (error) return <p className="font-bold text-red-500">{error}</p>;
  if (!booking) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
        <p className="font-bold">Booking not found</p>
        <p className="mt-1 text-sm text-ink/60">It may belong to another account or have been removed.</p>
        <Link href="/driver/bookings" className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">← My bookings</Link>
      </div>
    );
  }

  async function act(path: string) {
    setBusy(true);
    setActionMsg(null);
    try {
      const r = await fetch(path, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setActionMsg(d.error ?? "Action failed");
      else setActionMsg("Done — list refreshed.");
      void reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/driver/bookings" className="text-sm font-bold text-ink/60 hover:text-ink">← My bookings</Link>

      <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold tracking-widest text-brand uppercase">Booking #{bookingRef(booking.id)}</p>
            <h2 className="mt-1 text-2xl font-extrabold">{booking.spaceTitle ?? "Parking space"}</h2>
            <p className="mt-1 text-sm text-ink/60">{booking.spaceAddress ?? ""}</p>
          </div>
          <div className="flex gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-extrabold capitalize ${BOOKING_STATUS_STYLE[booking.status] ?? "bg-ink/10"}`}>{booking.status}</span>
            {booking.paymentStatus && (
              <span className={`rounded-full px-3 py-1 text-xs font-extrabold capitalize ${PAYMENT_STATUS_STYLE[booking.paymentStatus] ?? "bg-ink/10"}`}>{booking.paymentStatus}</span>
            )}
          </div>
        </div>

        <dl className="mt-6 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs font-bold text-ink/60">Date</dt><dd className="font-bold">{booking.date}</dd></div>
          <div><dt className="text-xs font-bold text-ink/60">Time</dt><dd className="font-bold">{booking.startTime} – {booking.endTime}</dd></div>
          <div><dt className="text-xs font-bold text-ink/60">Booked</dt><dd className="font-bold">{fmtDateTime(booking.createdAt)}</dd></div>
          <div><dt className="text-xs font-bold text-ink/60">Transaction ID</dt><dd className="font-mono font-bold">{booking.razorpayPaymentId ?? "—"}</dd></div>
        </dl>

        <div className="mt-6 rounded-xl bg-bg p-5">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-ink/60">Owner charge</dt><dd className="font-semibold">₹{booking.ownerCharge}</dd></div>
            <div className="flex justify-between text-ink/60"><dt>SpareBay platform markup</dt><dd>₹{booking.markup}</dd></div>
            {booking.loyaltyDiscount > 0 && (
              <div className="flex justify-between font-semibold text-free"><dt>Loyalty discount</dt><dd>−₹{booking.loyaltyDiscount}</dd></div>
            )}
            <div className="flex justify-between border-t border-line pt-1.5 font-extrabold"><dt>You paid</dt><dd className="text-brand">₹{booking.subtotal}</dd></div>
            <div className="flex justify-between text-xs text-ink/70"><dt>Owner allocation (80%)</dt><dd>₹{booking.ownerPayout}</dd></div>
            <div className="flex justify-between text-[11px] text-ink/60"><dt>SpareBay allocation (20%)</dt><dd>₹{booking.platformRevenue}</dd></div>
            <div className="flex justify-between text-xs text-ink/60"><dt>Payment method</dt><dd className="capitalize">{booking.paymentMethod ?? "—"}</dd></div>
            <div className="flex justify-between text-xs text-ink/60"><dt>Payout status</dt><dd className="capitalize">{booking.settlementStatus ?? "accrued"}</dd></div>
          </dl>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {booking.status === "pending" && (
            <Link href={`/checkout/${booking.id}`} className="rounded-xl bg-brand px-5 py-3 text-sm font-extrabold text-card transition hover:brightness-110">
              Pay now · ₹{booking.subtotal}
            </Link>
          )}
          <button onClick={() => setReceipt(true)} className="rounded-xl border border-line px-5 py-3 text-sm font-bold transition hover:border-brand/50">
            View / print receipt
          </button>
          {(booking.status === "pending" || booking.status === "confirmed") && (
            <button
              disabled={busy}
              onClick={() => act(`/api/bookings/${booking.id}/cancel`)}
              className="rounded-xl border border-red-500/40 px-5 py-3 text-sm font-bold text-red-600 transition hover:bg-red-500/10 disabled:opacity-50"
            >
              {busy ? "…" : "Cancel booking"}
            </button>
          )}
        </div>
        {actionMsg && <p className="mt-3 text-xs font-bold text-ink/60">{actionMsg}</p>}
      </section>

      {receipt && profile && <ReceiptModal booking={booking} profile={profile} onClose={() => setReceipt(false)} />}
    </div>
  );
}
