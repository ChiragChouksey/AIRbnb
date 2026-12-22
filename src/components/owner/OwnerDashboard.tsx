"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useMarketplace } from "@/lib/useMarketplace";

const DAY = 864e5;

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
      <p className="text-xs font-extrabold tracking-widest text-ink/50 uppercase">{label}</p>
      <p className="mt-2 text-3xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/50">{hint}</p>}
    </div>
  );
}

function EarningsChart({ bookings }: { bookings: { createdAt: string; ownerPayout: number; status: string }[] }) {
  const days = useMemo(() => {
    const out: { label: string; total: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      // eslint-disable-next-line react-hooks/purity -- chart is intentionally relative to today
      const d = new Date(Date.now() - i * DAY);
      const key = d.toISOString().slice(0, 10);
      const total = bookings
        .filter((b) => b.status !== "cancelled" && b.createdAt.slice(0, 10) === key)
        .reduce((s, b) => s + b.ownerPayout, 0);
      out.push({
        label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        total,
      });
    }
    return out;
  }, [bookings]);

  const max = Math.max(...days.map((d) => d.total), 1);
  const hasData = days.some((d) => d.total > 0);

  return (
    <div className="rounded-2xl border border-line bg-card p-6 shadow-card">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-extrabold">Earnings — last 14 days</h3>
          <p className="text-xs text-ink/50">Owner payout after 10% commission</p>
        </div>
        <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-ink/70">
          Demo data
        </span>
      </div>
      <div className="mt-6 flex h-40 items-end gap-1.5">
        {days.map((d, i) => (
          <div key={i} className="group relative flex flex-1 flex-col items-center gap-1">
            <div className="pointer-events-none absolute -top-8 rounded-md bg-night px-2 py-1 text-[10px] font-bold whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100">
              ₹{d.total}
            </div>
            <div
              className={`w-full rounded-t-md transition-all ${
                d.total > 0 ? "bg-brand group-hover:bg-brand-deep" : "bg-ink/10"
              }`}
              style={{ height: `${Math.max((d.total / max) * 100, d.total > 0 ? 6 : 3)}%` }}
            />
            <span className="text-[9px] font-semibold text-ink/40">{d.label.split(" ")[0]}</span>
          </div>
        ))}
      </div>
      {!hasData && (
        <p className="mt-3 text-center text-xs text-ink/50">
          No bookings yet — complete a demo reservation and it will show up here.
        </p>
      )}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-blue-500/15 text-blue-600",
  pending: "bg-amber-500/15 text-amber-600",
  completed: "bg-free/15 text-free",
  cancelled: "bg-red-500/15 text-red-500",
};

export function OwnerDashboard() {
  const mk = useMarketplace();

  const stats = useMemo(() => {
    const active = mk.bookings.filter((b) => b.status === "confirmed" || b.status === "pending");
    const earnings = mk.bookings
      .filter((b) => b.status !== "cancelled")
      .reduce((s, b) => s + b.ownerPayout, 0);
    const avgRating =
      mk.spaces.reduce((s, x) => s + x.rating, 0) / Math.max(mk.spaces.length, 1);
    return {
      listings: mk.spaces.length,
      activeBookings: active.length,
      earnings,
      avgRating: avgRating.toFixed(1),
    };
  }, [mk.spaces, mk.bookings]);

  const spaceName = (id: string) => mk.spaces.find((s) => s.id === id)?.title ?? id;

  return (
    <main className="min-h-screen bg-bg px-5 py-8 md:px-10">
      <div className="mx-auto max-w-6xl">
        {/* header */}
        <header className="flex flex-wrap items-center gap-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight">
            Spare<span className="text-brand">Bay</span>
          </Link>
          <span className="rounded-full bg-accent/20 px-3 py-1 text-xs font-extrabold tracking-wide text-ink/70 uppercase">
            Owner dashboard · demo
          </span>
          <div className="ml-auto flex gap-2">
            <Link
              href="/#list"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-card transition-colors hover:brightness-110"
            >
              + Add listing
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-line bg-card px-4 py-2 text-sm font-bold transition-colors hover:border-brand/50"
            >
              View site
            </Link>
          </div>
        </header>

        <h1 className="mt-8 text-3xl font-extrabold tracking-tight md:text-4xl">
          Your parking business
        </h1>
        <p className="mt-2 text-ink/60">
          Demo dashboard — figures reflect bookings made in this browser session
          only. Supabase auth and persistent earnings arrive in Phase 2.
        </p>

        {/* stats */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Listings" value={String(stats.listings)} hint="Across the demo city" />
          <StatCard label="Active bookings" value={String(stats.activeBookings)} hint="Confirmed + pending" />
          <StatCard label="Est. earnings" value={`₹${stats.earnings.toLocaleString("en-IN")}`} hint="After 10% commission" />
          <StatCard label="Avg. rating" value={stats.avgRating} hint="Across all spaces" />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <EarningsChart bookings={mk.bookings} />

          {/* booking requests */}
          <div className="rounded-2xl border border-line bg-card p-6 shadow-card">
            <h3 className="font-extrabold">Booking requests</h3>
            {mk.bookings.length === 0 ? (
              <p className="mt-4 text-sm text-ink/50">
                No bookings yet. Make a demo reservation from the marketplace and
                it will appear here.
              </p>
            ) : (
              <ul className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
                {[...mk.bookings].reverse().map((b) => (
                  <li key={b.id} className="rounded-xl border border-line p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold">{spaceName(b.spaceId)}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${STATUS_STYLE[b.status]}`}>
                        {b.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink/50">
                      {b.date} · {b.startTime}–{b.endTime} · Guest driver
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-free">+₹{b.ownerPayout}</span>
                      <div className="flex gap-1.5">
                        {b.status === "confirmed" && (
                          <button
                            onClick={() => mk.updateBookingStatus(b.id, "completed")}
                            className="rounded-md bg-free/15 px-2.5 py-1 text-[11px] font-bold text-free hover:bg-free/25"
                          >
                            Complete
                          </button>
                        )}
                        {b.status !== "cancelled" && b.status !== "completed" && (
                          <button
                            onClick={() => mk.cancelBooking(b.id)}
                            className="rounded-md bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-500 hover:bg-red-500/20"
                          >
                            Decline
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* listings */}
        <div className="mt-6 rounded-2xl border border-line bg-card shadow-card">
          <div className="flex items-center justify-between border-b border-line p-6 pb-4">
            <h3 className="font-extrabold">Your listings</h3>
            <span className="text-xs text-ink/50">{mk.spaces.length} total</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs tracking-wide text-ink/50 uppercase">
                  <th className="px-6 py-3 font-bold">Space</th>
                  <th className="px-4 py-3 font-bold">Type</th>
                  <th className="px-4 py-3 font-bold">Price/hr</th>
                  <th className="px-4 py-3 font-bold">Rating</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {mk.spaces.map((s) => {
                  const custom = s.id.startsWith("custom-");
                  return (
                    <tr key={s.id} className="border-b border-line/60 last:border-0">
                      <td className="px-6 py-3.5">
                        <p className="font-bold">{s.title}</p>
                        <p className="text-xs text-ink/50">{s.area}</p>
                      </td>
                      <td className="px-4 py-3.5 capitalize">{s.type}</td>
                      <td className="px-4 py-3.5 font-bold">₹{s.pricePerHour}</td>
                      <td className="px-4 py-3.5">★ {s.rating}</td>
                      <td className="px-4 py-3.5">
                        {custom ? (
                          <button
                            onClick={() => mk.updateSpace(s.id, { available: !s.available })}
                            className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                              s.available ? "bg-free/15 text-free" : "bg-busy/20 text-busy"
                            }`}
                          >
                            {s.available ? "Live" : "Paused"}
                          </button>
                        ) : (
                          <span className="rounded-full bg-ink/10 px-3 py-1 text-xs font-bold text-ink/50">
                            Demo listing
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-ink/40">
          SpareBay owner demo — authentication, payouts and persistent analytics
          ship with the Supabase backend in Phase 2.
        </p>
      </div>
    </main>
  );
}
