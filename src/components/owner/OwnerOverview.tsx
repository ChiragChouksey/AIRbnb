"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useOwnerData } from "@/lib/useOwnerData";
import { BOOKING_STATUS_STYLE } from "@/lib/useAccountData";
import type { ParkingSpace } from "@/lib/types";

const DAY = 864e5;

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
      <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/60">{hint}</p>}
    </div>
  );
}

export function OwnerOverview() {
  const { data, loading, error, reload } = useOwnerData();
  const [openId, setOpenId] = useState<string | null>(null);

  const bookings = useMemo(() => data?.bookings ?? [], [data]);
  const recent = useMemo(() => [...bookings].reverse().slice(0, 6), [bookings]);
  const avgRating = data?.spaces.length
    ? (data.spaces.reduce((s, x) => s + x.rating, 0) / data.spaces.length).toFixed(1)
    : "—";

  // 14-day chart from the server daily series
  const days = useMemo(() => {
    const byDay = new Map((data?.daily ?? []).map((d) => [d.day, d.total]));
    const out: { label: string; total: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      // eslint-disable-next-line react-hooks/purity -- chart is intentionally relative to today
      const d = new Date(Date.now() - i * DAY);
      const key = d.toISOString().slice(0, 10);
      out.push({ label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), total: byDay.get(key) ?? 0 });
    }
    return out;
  }, [data?.daily]);
  const max = Math.max(...days.map((d) => d.total), 1);

  async function act(path: string) {
    await fetch(path, { method: "POST" });
    void reload();
  }

  if (loading) return <p className="font-extrabold text-ink/60">Loading your dashboard…</p>;
  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-sm font-semibold text-red-600">
        {error} — owner pages need the <code>owner</code> role. Choose &quot;List My Space&quot; during onboarding or switch to owner mode.
      </div>
    );
  }
  if (!data) return null;

  const spaceName = (id: string) => data.spaces.find((s) => s.id === id)?.title ?? id;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Listings" value={String(data.spaces.length)} hint="Your spaces" />
        <StatCard label="Active bookings" value={String(data.stats.pending)} hint={`${data.stats.completed} completed`} />
        <StatCard label="Est. earnings" value={`₹${data.stats.revenue.toLocaleString("en-IN")}`} hint="80% owner allocation on confirmed + completed" />
        <StatCard label="Avg. rating" value={avgRating} hint="Across your spaces" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* earnings chart */}
        <div className="rounded-2xl border border-line bg-card p-6 shadow-card">
          <h3 className="font-extrabold">Earnings — last 14 days</h3>
          <p className="text-xs text-ink/60">Owner allocation (80% of amounts collected)</p>
          <div className="mt-6 flex h-40 items-end gap-1.5">
            {days.map((d, i) => (
              <div key={i} className="group relative flex flex-1 flex-col items-center gap-1">
                <div className="pointer-events-none absolute -top-8 rounded-md bg-night px-2 py-1 text-[10px] font-bold whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100">
                  ₹{d.total}
                </div>
                <div
                  className={`w-full rounded-t-md transition-all ${d.total > 0 ? "bg-brand group-hover:bg-brand-deep" : "bg-ink/10"}`}
                  style={{ height: `${Math.max((d.total / max) * 100, d.total > 0 ? 6 : 3)}%` }}
                />
                <span className="text-[9px] font-semibold text-ink/60">{d.label.split(" ")[0]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* recent booking requests */}
        <div className="rounded-2xl border border-line bg-card p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold">Recent bookings</h3>
            <Link href="/owner/bookings" className="text-xs font-extrabold text-brand hover:underline">View all</Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-4 text-sm text-ink/70">No bookings yet — share your listing to get your first guest.</p>
          ) : (
            <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
              {recent.map((b) => (
                <li key={b.id} className="rounded-xl border border-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <button onClick={() => setOpenId(openId === b.id ? null : b.id)} className="truncate text-left text-sm font-bold hover:text-brand">
                      {spaceName(b.spaceId)}
                    </button>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${BOOKING_STATUS_STYLE[b.status] ?? "bg-ink/10"}`}>{b.status}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink/70">{b.date} · {b.startTime}–{b.endTime}</p>
                  {openId === b.id && (
                    <div className="mt-2 space-y-1.5 border-t border-line/60 pt-2 text-xs">
                      <p className="text-ink/60">You receive <strong className="text-free">₹{b.ownerPayout}</strong> (80% of ₹{b.subtotal} collected)</p>
                      <p className="text-ink/60">Payment: {b.paymentStatus ?? "pending"}{b.razorpayPaymentId ? ` · ${b.razorpayPaymentId}` : ""}</p>
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-free">+₹{b.ownerPayout}</span>
                    <div className="flex gap-1.5">
                      {b.status === "confirmed" && (
                        <button onClick={() => act(`/api/bookings/${b.id}/complete`)} className="rounded-md bg-free/15 px-2.5 py-1 text-[11px] font-bold text-free hover:bg-free/25">Complete</button>
                      )}
                      {(b.status === "pending" || b.status === "confirmed") && (
                        <button onClick={() => act(`/api/bookings/${b.id}/cancel`)} className="rounded-md bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-500/20">Decline</button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* listings snapshot */}
      <div className="rounded-2xl border border-line bg-card shadow-card">
        <div className="flex items-center justify-between border-b border-line p-6 pb-4">
          <h3 className="font-extrabold">Your listings</h3>
          <Link href="/owner/listings" className="text-xs font-extrabold text-brand hover:underline">Manage all →</Link>
        </div>
        {data.spaces.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-bold">No listings yet</p>
            <Link href="/owner/listings/new" className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">Add your first parking space</Link>
          </div>
        ) : (
          <ul className="divide-y divide-line/60">
            {data.spaces.slice(0, 5).map((s: ParkingSpace) => (
              <li key={s.id} className="flex items-center justify-between px-6 py-3.5">
                <div className="min-w-0">
                  <p className="truncate font-bold">{s.title}</p>
                  <p className="text-xs text-ink/60">{s.area} · ₹{s.pricePerHour}/hr · ★ {s.rating}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${s.available ? "bg-free/15 text-free" : "bg-busy/20 text-busy"}`}>
                  {s.available ? "Live" : "Paused"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
