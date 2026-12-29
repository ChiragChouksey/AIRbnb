"use client";

import Link from "next/link";
import {
  BOOKING_STATUS_STYLE,
  PAYMENT_STATUS_STYLE,
  fmtDateTime,
  type AccountProfile,
  type DisplayBooking,
} from "@/lib/useAccountData";

export function bookingRef(id: string) {
  return id.slice(0, 8).toUpperCase();
}

export function BookingRow({
  b,
  open,
  onToggle,
  onReceipt,
  onPay,
}: {
  b: DisplayBooking;
  open: boolean;
  onToggle: () => void;
  onReceipt: () => void;
  onPay?: () => void;
}) {
  return (
    <li className="rounded-xl border border-line">
      <button onClick={onToggle} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">
            {b.spaceTitle ?? b.spaceId} <span className="ml-1 font-mono text-[10px] text-ink/50">#{bookingRef(b.id)}</span>
          </p>
          <p className="text-xs text-ink/60">
            {b.spaceAddress ?? ""} {b.date} {b.startTime}–{b.endTime}
          </p>
        </div>
        {b.loyaltyDiscount > 0 && (
          <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-extrabold text-brand">−₹{b.loyaltyDiscount} loyalty</span>
        )}
        <span className="text-sm font-extrabold">₹{b.subtotal}</span>
        {b.paymentStatus && (
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${PAYMENT_STATUS_STYLE[b.paymentStatus] ?? "bg-ink/10"}`}>
            {b.paymentStatus}
          </span>
        )}
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${BOOKING_STATUS_STYLE[b.status] ?? "bg-ink/10"}`}>{b.status}</span>
      </button>
      {open && (
        <div className="border-t border-line/60 px-4 py-3">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-3">
            <div><dt className="text-ink/60">Owner charge</dt><dd className="font-bold">₹{b.ownerCharge}</dd></div>
            <div><dt className="text-ink/60">Platform markup</dt><dd className="font-bold">₹{b.markup}</dd></div>
            <div><dt className="text-ink/60">Loyalty discount</dt><dd className="font-bold text-brand">−₹{b.loyaltyDiscount}</dd></div>
            <div><dt className="text-ink/60">You paid</dt><dd className="font-extrabold">₹{b.subtotal}</dd></div>
            <div><dt className="text-ink/60">Owner allocation (80%)</dt><dd className="font-bold">₹{b.ownerPayout}</dd></div>
            <div><dt className="text-ink/60">SpareBay (20%)</dt><dd className="font-bold">₹{b.platformRevenue}</dd></div>
            <div><dt className="text-ink/60">Payment</dt><dd className="font-bold capitalize">{b.paymentStatus ?? "—"}{b.paymentMethod ? ` · ${b.paymentMethod}` : ""}</dd></div>
            <div><dt className="text-ink/60">Txn ID</dt><dd className="font-mono font-bold">{b.razorpayPaymentId ?? "—"}</dd></div>
            <div><dt className="text-ink/60">Payout status</dt><dd className="font-bold capitalize">{b.settlementStatus ?? "—"}</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={onReceipt} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold hover:border-brand/50">
              View / print receipt
            </button>
            {b.status === "pending" && onPay && (
              <Link href={`/checkout/${b.id}`} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-extrabold text-card transition hover:brightness-110">
                Pay now · ₹{b.subtotal}
              </Link>
            )}
            {b.id && (
              <Link href={`/driver/bookings/${b.id}`} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold hover:border-brand/50">
                Details
              </Link>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export function ReceiptModal({ booking: b, profile, onClose }: { booking: DisplayBooking; profile: AccountProfile | { name: string; email: string; fullName: string | null }; onClose: () => void }) {
  const ref = bookingRef(b.id);
  const name = profile.fullName || profile.name;
  const email = profile.email;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div id="sb-receipt" className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-card" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-lg font-extrabold">Spare<span className="text-brand">Bay</span></p>
          <button onClick={onClose} className="text-ink/60 hover:text-ink">✕</button>
        </div>
        <p className="mt-1 text-xs text-ink/60">Booking receipt · #{ref}</p>
        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-ink/60">Customer</dt><dd className="font-bold">{name} · {email}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">Space</dt><dd className="font-bold">{b.spaceTitle ?? b.spaceId}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">When</dt><dd className="font-bold">{b.date} {b.startTime}–{b.endTime}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">Owner charge</dt><dd>₹{b.ownerCharge}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">Platform markup</dt><dd>₹{b.markup}</dd></div>
          {b.loyaltyDiscount > 0 && <div className="flex justify-between text-brand"><dt>Loyalty discount</dt><dd>−₹{b.loyaltyDiscount}</dd></div>}
          <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold"><dt>Total paid</dt><dd>₹{b.subtotal}</dd></div>
          <div className="flex justify-between text-xs text-ink/60"><dt>Owner allocation (80%)</dt><dd>₹{b.ownerPayout}</dd></div>
          <div className="flex justify-between text-xs text-ink/60"><dt>SpareBay allocation (20%)</dt><dd>₹{b.platformRevenue}</dd></div>
          <div className="flex justify-between text-xs text-ink/60"><dt>Payment</dt><dd className="capitalize">{b.paymentStatus ?? "sandbox"}{b.razorpayPaymentId ? ` · ${b.razorpayPaymentId}` : ""}</dd></div>
          <div className="flex justify-between text-xs text-ink/60"><dt>Booked</dt><dd>{fmtDateTime(b.createdAt)}</dd></div>
        </dl>
        <div className="mt-5 flex gap-2">
          <button onClick={() => window.print()} className="flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-card">Print</button>
          <button onClick={onClose} className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold">Close</button>
        </div>
      </div>
    </div>
  );
}
