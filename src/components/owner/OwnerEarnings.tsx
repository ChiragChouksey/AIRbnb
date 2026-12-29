"use client";

import { useMemo } from "react";
import { useOwnerData } from "@/lib/useOwnerData";
import { usePlatformMode } from "@/lib/client-api";
import { useMarketplace } from "@/lib/useMarketplace";
import { fmtDateTime } from "@/lib/useAccountData";

export function OwnerEarnings() {
  const platform = usePlatformMode();
  if (!platform.ready) return <p className="font-extrabold text-ink/60">Loading…</p>;
  if (!platform.dbEnabled) return <OwnerEarningsDemo />;
  return <OwnerEarningsLive />;
}

function OwnerEarningsLive() {
  const { data, loading, error } = useOwnerData();

  const rows = useMemo(() => {
    const bookings = data?.bookings ?? [];
    return [...bookings]
      .filter((b) => b.status !== "cancelled")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data]);

  const totals = useMemo(() => {
    const earned = rows.reduce((s, b) => s + b.ownerPayout, 0);
    const pending = rows.filter((b) => b.status === "pending" || b.status === "confirmed").reduce((s, b) => s + b.ownerPayout, 0);
    const settled = rows.filter((b) => b.status === "completed").reduce((s, b) => s + b.ownerPayout, 0);
    return { earned, pending, settled };
  }, [rows]);

  if (loading) return <p className="font-extrabold text-ink/60">Loading earnings…</p>;
  if (error) return <p className="font-bold text-red-500">{error}</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">Allocated earnings</p>
          <p className="mt-1 text-2xl font-extrabold">₹{totals.earned.toLocaleString("en-IN")}</p>
          <p className="mt-1 text-xs text-ink/60">80% of all amounts collected</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">In progress</p>
          <p className="mt-1 text-2xl font-extrabold">₹{totals.pending.toLocaleString("en-IN")}</p>
          <p className="mt-1 text-xs text-ink/60">Pending + confirmed bookings</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">From completed trips</p>
          <p className="mt-1 text-2xl font-extrabold">₹{totals.settled.toLocaleString("en-IN")}</p>
          <p className="mt-1 text-xs text-ink/60">Completed parking sessions</p>
        </div>
      </div>

      <section className="rounded-2xl border border-line bg-card shadow-card">
        <div className="border-b border-line p-6 pb-4">
          <h3 className="font-extrabold">Earnings ledger</h3>
          <p className="text-xs text-ink/60">Allocation ≠ payout — bank settlements are tracked separately.</p>
        </div>
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink/60">No earnings yet — completed bookings will appear here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs tracking-wide text-ink/60 uppercase">
                  <th className="px-6 py-3 font-bold">Booking</th>
                  <th className="px-4 py-3 font-bold">Space</th>
                  <th className="px-4 py-3 font-bold">Collected</th>
                  <th className="px-4 py-3 font-bold">Your 80%</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Date</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.id} className="border-b border-line/60 last:border-0">
                    <td className="px-6 py-3 font-mono text-xs font-bold">#{b.id.slice(0, 8).toUpperCase()}</td>
                    <td className="max-w-44 truncate px-4 py-3 font-semibold">{b.spaceTitle ?? data?.spaces.find((s) => s.id === b.spaceId)?.title ?? "—"}</td>
                    <td className="px-4 py-3">₹{b.subtotal}</td>
                    <td className="px-4 py-3 font-extrabold text-free">₹{b.ownerPayout}</td>
                    <td className="px-4 py-3 capitalize text-xs">{b.status}{b.settlementStatus ? ` · ${b.settlementStatus}` : ""}</td>
                    <td className="px-4 py-3 text-xs text-ink/60">{fmtDateTime(b.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function OwnerEarningsDemo() {
  const mk = useMarketplace();
  const rows = mk.bookings.filter((b) => b.status !== "cancelled");
  const total = rows.reduce((s, b) => s + b.ownerPayout, 0);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-700">
        Demo mode — earnings reflect bookings made in this browser only.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">Allocated earnings</p>
          <p className="mt-1 text-2xl font-extrabold">₹{total.toLocaleString("en-IN")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">Bookings</p>
          <p className="mt-1 text-2xl font-extrabold">{rows.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">Completed trips</p>
          <p className="mt-1 text-2xl font-extrabold">
            {rows.filter((b) => b.status === "completed").length}
          </p>
        </div>
      </div>
    </div>
  );
}
