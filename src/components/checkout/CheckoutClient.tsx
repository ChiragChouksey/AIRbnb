"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { useDriverData } from "@/lib/useDriverData";
import { usePlatformMode } from "@/lib/client-api";
import { openRazorpayCheckout } from "@/lib/razorpay-client";
import { bookingRef } from "@/components/driver/BookingsShared";

type Stage = "loading" | "ready" | "paying" | "verifying" | "success" | "failed" | "unavailable";

const METHODS = [
  { id: "upi", icon: "📲", title: "UPI", desc: "Google Pay, PhonePe, Paytm & other UPI apps" },
  { id: "card", icon: "💳", title: "Credit / Debit card", desc: "Visa, Mastercard, RuPay & more" },
  { id: "netbanking", icon: "🏦", title: "Net banking", desc: "All major Indian banks" },
  { id: "wallet", icon: "👛", title: "Wallets", desc: "Razorpay-supported wallets" },
] as const;

export function CheckoutClient({ bookingId }: { bookingId: string }) {
  const platform = usePlatformMode();
  const { data: session, isPending } = authClient.useSession();
  const { bookings, loading, error, reload } = useDriverData();

  const [stage, setStage] = useState<Stage>("ready");
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("upi");
  const [failMsg, setFailMsg] = useState("");

  const booking = useMemo(() => bookings.find((b) => b.id === bookingId) ?? null, [bookings, bookingId]);

  async function startPayment() {
    if (!booking) return;
    setStage("paying");
    setFailMsg("");
    try {
      const r = await fetch(`/api/bookings/${booking.id}/pay`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (r.status === 503 && d.sandbox) {
        setFailMsg("Payments aren’t configured on this deployment — the booking stays pending until Razorpay keys are added.");
        setStage("failed");
        return;
      }
      if (!r.ok || !d.orderId) {
        setFailMsg(d.error ?? "Could not start payment — please retry.");
        setStage("ready");
        return;
      }
      const result = await openRazorpayCheckout({
        keyId: d.keyId,
        orderId: d.orderId,
        amountPaise: d.amount ?? Math.round(booking.subtotal * 100),
        description: `${d.spaceTitle ?? booking.spaceTitle ?? "Parking"} · booking #${bookingRef(booking.id)}`,
        email: session?.user?.email,
      });

      if (!result.paid) {
        setFailMsg("Payment cancelled — your booking is still reserved as pending. You can retry anytime.");
        setStage("ready");
        return;
      }

      setStage("verifying");
      const v = await fetch("/api/payments/razorpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: booking.id,
          orderId: result.orderId,
          paymentId: result.paymentId,
          signature: result.signature,
        }),
      });
      const vd = await v.json().catch(() => ({}));
      if (v.ok) {
        setStage("success");
        void reload();
      } else {
        setFailMsg(vd.error ?? "Payment verification failed — if money was debited it will be reconciled automatically. Please retry or contact support.");
        setStage("ready");
      }
    } catch {
      setFailMsg("Network error — please try again.");
      setStage("ready");
    }
  }

  if (!platform.ready || isPending || loading) {
    return <Shell><p className="font-extrabold text-ink/60">Loading checkout…</p></Shell>;
  }
  if (!platform.dbEnabled) {
    return (
      <Shell>
        <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
          <p className="text-3xl">💳</p>
          <p className="mt-3 font-extrabold">Demo mode</p>
          <p className="mt-1 text-sm text-ink/60">Live checkout activates once Razorpay and the database are configured.</p>
          <Link href="/driver/bookings" className="mt-4 inline-block rounded-lg border border-line px-4 py-2 text-sm font-bold">← My bookings</Link>
        </div>
      </Shell>
    );
  }
  if (!session?.user) {
    return (
      <Shell>
        <div className="mx-auto max-w-md rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
          <p className="text-3xl">🔒</p>
          <p className="mt-3 font-extrabold">Sign in to continue</p>
          <p className="mt-1 text-sm text-ink/60">Checkout is tied to your account — log in to pay for this booking.</p>
          <Link href="/login" className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">Sign in</Link>
        </div>
      </Shell>
    );
  }
  if (!booking) {
    return (
      <Shell>
        <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
          <p className="font-extrabold">Booking not found</p>
          <p className="mt-1 text-sm text-ink/60">{error ?? "It may belong to another account."}</p>
          <Link href="/driver/bookings" className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">← My bookings</Link>
        </div>
      </Shell>
    );
  }

  // Already paid / confirmed
  if (booking.status !== "pending" || stage === "success") {
    return (
      <Shell>
        <div className="mx-auto max-w-lg rounded-3xl border border-line bg-card p-8 text-center shadow-lift">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-free/15 text-3xl text-free">✓</div>
          <h2 className="mt-4 text-2xl font-extrabold">{booking.status === "completed" ? "Trip completed" : "Booking confirmed"}</h2>
          <p className="mt-2 text-sm text-ink/60">
            {booking.paymentStatus === "captured"
              ? "Payment verified and captured by Razorpay. Your receipt is in My Bookings."
              : "Your reservation is confirmed. Show the reference at the space."}
          </p>
          <div className="mt-5 rounded-xl bg-bg p-4 text-left text-sm">
            <div className="flex justify-between py-1"><span className="text-ink/60">Space</span><span className="font-bold">{booking.spaceTitle ?? "—"}</span></div>
            <div className="flex justify-between py-1"><span className="text-ink/60">When</span><span className="font-bold">{booking.date} · {booking.startTime}–{booking.endTime}</span></div>
            <div className="flex justify-between py-1"><span className="text-ink/60">Total paid</span><span className="font-extrabold text-brand">₹{booking.subtotal}</span></div>
            <div className="flex justify-between py-1"><span className="text-ink/60">Reference</span><span className="font-mono text-xs font-bold">#{bookingRef(booking.id)}</span></div>
          </div>
          <div className="mt-6 flex justify-center gap-2">
            <Link href={`/driver/bookings/${booking.id}`} className="rounded-xl bg-brand px-5 py-3 text-sm font-extrabold text-card">View booking</Link>
            <Link href="/driver/bookings" className="rounded-xl border border-line px-5 py-3 text-sm font-bold">All bookings</Link>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_360px]">
        {/* payment method selection */}
        <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
          <h2 className="font-extrabold">Payment method</h2>
          <p className="mt-1 text-xs text-ink/60">
            All methods are processed securely inside Razorpay Checkout — SpareBay never sees your card, UPI PIN or banking credentials.
          </p>
          <div className="mt-5 space-y-2.5">
            {METHODS.map((m) => (
              <button
                key={m.id}
                onClick={() => setMethod(m.id)}
                className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition ${
                  method === m.id ? "border-brand bg-brand/5 ring-1 ring-brand/40" : "border-line hover:border-brand/40"
                }`}
              >
                <span className="text-2xl" aria-hidden>{m.icon}</span>
                <span className="flex-1">
                  <span className="block text-sm font-extrabold">{m.title}</span>
                  <span className="block text-xs text-ink/60">{m.desc}</span>
                </span>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${method === m.id ? "border-brand bg-brand" : "border-ink/25"}`}>
                  {method === m.id && <span className="h-2 w-2 rounded-full bg-card" />}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-4 rounded-xl bg-bg px-4 py-3 text-[11px] font-semibold text-ink/60">
            Razorpay Checkout shows the exact apps and banks enabled on the merchant account — availability can vary by device and transaction.
          </p>

          {failMsg && stage !== "verifying" && (
            <p className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600">{failMsg}</p>
          )}

          <button
            onClick={startPayment}
            disabled={stage === "paying" || stage === "verifying"}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-4 font-extrabold text-card shadow-lg transition-all hover:brightness-110 disabled:opacity-50"
          >
            {(stage === "paying" || stage === "verifying") && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            {stage === "paying" ? "Opening secure checkout…" : stage === "verifying" ? "Verifying payment…" : `Pay ₹${booking.subtotal} securely`}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-ink/50">
            🔒 Powered by Razorpay · UPI, cards, net banking & wallets
          </p>
        </section>

        {/* order summary */}
        <aside className="h-fit rounded-2xl border border-line bg-card p-6 shadow-card lg:sticky lg:top-6">
          <h3 className="font-extrabold">Order summary</h3>
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-ink/60">Space</dt><dd className="max-w-40 truncate text-right font-bold">{booking.spaceTitle ?? "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-ink/60">When</dt><dd className="font-bold">{booking.date} · {booking.startTime}–{booking.endTime}</dd></div>
            <div className="flex justify-between"><dt className="text-ink/60">Owner charge</dt><dd>₹{booking.ownerCharge}</dd></div>
            <div className="flex justify-between text-ink/60"><dt>Platform markup</dt><dd>₹{booking.markup}</dd></div>
            {booking.loyaltyDiscount > 0 && (
              <div className="flex justify-between font-semibold text-free"><dt>Loyalty discount</dt><dd>−₹{booking.loyaltyDiscount}</dd></div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold"><dt>Total payable</dt><dd className="text-brand">₹{booking.subtotal}</dd></div>
            <div className="flex justify-between text-[11px] text-ink/60"><dt>Booking ref</dt><dd className="font-mono">#{bookingRef(booking.id)}</dd></div>
          </dl>
          <Link href={`/driver/bookings/${booking.id}`} className="mt-4 block text-center text-xs font-bold text-ink/60 hover:text-ink">
            ← Back to booking
          </Link>
        </aside>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-bg px-5 py-10">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-xl font-extrabold tracking-tight">Spare<span className="text-brand">Bay</span></Link>
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}

