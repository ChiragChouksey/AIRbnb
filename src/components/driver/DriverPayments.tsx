"use client";

import Link from "next/link";
import { useDriverData } from "@/lib/useDriverData";
import { usePlatformMode } from "@/lib/client-api";
import { PAYMENT_STATUS_STYLE, fmtDateTime } from "@/lib/useAccountData";
import { bookingRef } from "./BookingsShared";

const METHOD_LABEL: Record<string, string> = {
  razorpay: "Razorpay",
  sandbox: "Sandbox (no charge)",
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
};

export function DriverPayments() {
  const platform = usePlatformMode();
  const { bookings, loading, error } = useDriverData();

  if (!platform.ready || loading) return <p className="font-extrabold text-ink/60">Loading payments…</p>;
  if (!platform.dbEnabled) {
    return (
      <DemoNote>
        Demo mode — payment records appear once Razorpay and the database are configured.
      </DemoNote>
    );
  }
  if (error) return <p className="font-bold text-red-500">{error}</p>;

  const paid = bookings.filter((b) => b.paymentStatus || b.status === "completed" || b.status === "confirmed");

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <p className="text-sm text-ink/60">
        Every charge is processed by Razorpay — card, UPI and net-banking details never touch SpareBay servers.
      </p>
      {paid.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
          <p className="text-3xl">💳</p>
          <p className="mt-2 font-bold">No payments yet</p>
          <Link href="/driver/explore" className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">Book your first space</Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-card shadow-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs tracking-wide text-ink/60 uppercase">
                <th className="px-5 py-3 font-bold">Booking</th>
                <th className="px-4 py-3 font-bold">Space</th>
                <th className="px-4 py-3 font-bold">Amount</th>
                <th className="px-4 py-3 font-bold">Method</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Reference</th>
                <th className="px-4 py-3 font-bold">Date</th>
              </tr>
            </thead>
            <tbody>
              {paid.map((b) => (
                <tr key={b.id} className="border-b border-line/60 last:border-0">
                  <td className="px-5 py-3">
                    <Link href={`/driver/bookings/${b.id}`} className="font-mono text-xs font-bold text-brand hover:underline">#{bookingRef(b.id)}</Link>
                  </td>
                  <td className="max-w-40 truncate px-4 py-3 font-semibold">{b.spaceTitle ?? "—"}</td>
                  <td className="px-4 py-3 font-extrabold">₹{b.subtotal}</td>
                  <td className="px-4 py-3 capitalize">{METHOD_LABEL[b.paymentMethod ?? ""] ?? b.paymentMethod ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${PAYMENT_STATUS_STYLE[b.paymentStatus ?? ""] ?? "bg-ink/10"}`}>
                      {b.paymentStatus ?? b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{b.razorpayPaymentId ?? "—"}</td>
                  <td className="px-4 py-3 text-xs text-ink/60">{fmtDateTime(b.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function DemoNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
      <p className="text-3xl">💳</p>
      <p className="mt-2 text-sm text-ink/60">{children}</p>
    </div>
  );
}
