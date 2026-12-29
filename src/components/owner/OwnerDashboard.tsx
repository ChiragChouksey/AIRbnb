"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMarketplace } from "@/lib/useMarketplace";
import { authClient } from "@/lib/auth-client";
import { usePlatformMode, mapApiBooking } from "@/lib/client-api";
import type { ParkingSpace } from "@/lib/types";

const DAY = 864e5;

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
      <p className="text-xs font-extrabold tracking-widest text-ink/70 uppercase">{label}</p>
      <p className="mt-2 text-3xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/70">{hint}</p>}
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
          <p className="text-xs text-ink/70">Owner payout — markup funded separately</p>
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
            <span className="text-[9px] font-semibold text-ink/60">{d.label.split(" ")[0]}</span>
          </div>
        ))}
      </div>
      {!hasData && (
        <p className="mt-3 text-center text-xs text-ink/70">
          No bookings yet — complete a demo reservation and it will show up here.
        </p>
      )}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-blue-500/15 text-blue-600",
  pending: "bg-amber-500/15 text-amber-700",
  completed: "bg-free/15 text-free",
  cancelled: "bg-red-500/15 text-red-600",
};

export function OwnerDashboard() {
  const platform = usePlatformMode();
  const { data: session } = authClient.useSession();

  if (!platform.ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/60">Loading…</p>
      </main>
    );
  }
  if (platform.dbEnabled && session?.user) return <OwnerDashboardLive />;
  return <OwnerDashboardDemo />;
}

/* ---------------- Live (DB-backed) owner dashboard ---------------- */

interface OwnerStats {
  spaces: ParkingSpace[];
  bookings: Record<string, unknown>[];
  stats: { totalBookings: number; completed: number; pending: number; revenue: number };
  daily: { day: string; total: number }[];
}

function OwnerDashboardLive() {
  const [data, setData] = useState<OwnerStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ pricePerHour: "", pricePerDay: "", description: "" });

  const load = () =>
    fetch("/api/owner/stats")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Failed to load");
        setData(d);
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
     
  }, []);

  const bookings = useMemo(
    () => (data?.bookings ?? []).map(mapApiBooking),
    [data]
  );

  async function act(path: string, init?: RequestInit) {
    await fetch(path, { method: "POST", ...init });
    void load();
  }

  async function toggleSpace(s: ParkingSpace) {
    await fetch(`/api/listings/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available: !s.available }),
    });
    void load();
  }

  function startEdit(s: ParkingSpace) {
    setEditingId(s.id);
    setEditForm({
      pricePerHour: String(s.pricePerHour),
      pricePerDay: s.pricePerDay === null ? "" : String(s.pricePerDay),
      description: s.description ?? "",
    });
  }

  async function saveEdit(id: string) {
    const body: Record<string, unknown> = { description: editForm.description };
    const ph = Number(editForm.pricePerHour);
    if (ph > 0) body.pricePerHour = ph;
    const pd = editForm.pricePerDay.trim() === "" ? null : Number(editForm.pricePerDay);
    if (pd === null || pd > 0) body.pricePerDay = pd;
    await fetch(`/api/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setEditingId(null);
    void load();
  }

  const spaceName = (id: string) => data?.spaces.find((s) => s.id === id)?.title ?? id;
  const avgRating = data?.spaces.length
    ? (data.spaces.reduce((s, x) => s + x.rating, 0) / data.spaces.length).toFixed(1)
    : "—";

  return (
    <main className="min-h-screen bg-bg px-5 py-8 md:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center gap-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight">
            Spare<span className="text-brand">Bay</span>
          </Link>
          <span className="rounded-full bg-free/15 px-3 py-1 text-xs font-extrabold tracking-wide text-free uppercase">
            Owner dashboard · live
          </span>
          <div className="ml-auto flex gap-2">
            <Link href="/#list" className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-card transition-colors hover:brightness-110">
              + Add listing
            </Link>
            <Link href="/" className="rounded-lg border border-line bg-card px-4 py-2 text-sm font-bold transition-colors hover:border-brand/50">
              View site
            </Link>
          </div>
        </header>

        <h1 className="mt-8 text-3xl font-extrabold tracking-tight md:text-4xl">Your parking business</h1>
        <p className="mt-2 text-ink/60">Live data from your Neon database — real bookings, real payouts.</p>

        {error ? (
          <div className="mt-8 rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-sm font-semibold text-red-600">
            {error} — owner accounts need the <code>owner</code> role. Ask an admin to promote your account.
          </div>
        ) : !data ? (
          <p className="mt-8 font-extrabold text-ink/60">Loading your dashboard…</p>
        ) : (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Listings" value={String(data.spaces.length)} hint="Your spaces" />
              <StatCard label="Active bookings" value={String(data.stats.pending)} hint={`${data.stats.completed} completed`} />
              <StatCard label="Est. earnings" value={`₹${data.stats.revenue.toLocaleString("en-IN")}`} hint="Confirmed + completed payouts" />
              <StatCard label="Avg. rating" value={avgRating} hint="Across your spaces" />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              <EarningsChart bookings={bookings} />

              <div className="rounded-2xl border border-line bg-card p-6 shadow-card">
                <h3 className="font-extrabold">Booking requests</h3>
                {bookings.length === 0 ? (
                  <p className="mt-4 text-sm text-ink/70">No bookings yet — share your listing to get your first guest.</p>
                ) : (
                  <ul className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
                    {[...bookings].reverse().map((b) => (
                      <li key={b.id} className="rounded-xl border border-line p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-bold">{spaceName(b.spaceId)}</p>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${STATUS_STYLE[b.status]}`}>
                            {b.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-ink/70">
                          {b.date} · {b.startTime}–{b.endTime}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-sm font-extrabold text-free">+₹{b.ownerPayout}</span>
                          <div className="flex gap-1.5">
                            {b.status === "confirmed" && (
                              <button
                                onClick={() => act(`/api/bookings/${b.id}/complete`)}
                                className="rounded-md bg-free/15 px-2.5 py-1 text-[11px] font-bold text-free hover:bg-free/25"
                              >
                                Complete
                              </button>
                            )}
                            {(b.status === "pending" || b.status === "confirmed") && (
                              <button
                                onClick={() => act(`/api/bookings/${b.id}/cancel`)}
                                className="rounded-md bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-500/20"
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

            <div className="mt-6 rounded-2xl border border-line bg-card shadow-card">
              <div className="flex items-center justify-between border-b border-line p-6 pb-4">
                <h3 className="font-extrabold">Your listings</h3>
                <span className="text-xs text-ink/70">{data.spaces.length} total</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs tracking-wide text-ink/70 uppercase">
                      <th className="px-6 py-3 font-bold">Space</th>
                      <th className="px-4 py-3 font-bold">Type</th>
                      <th className="px-4 py-3 font-bold">Price/hr</th>
                      <th className="px-4 py-3 font-bold">Rating</th>
                      <th className="px-4 py-3 font-bold">Status</th>
                      <th className="px-4 py-3 font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.spaces.map((s) => (
                      <tr key={s.id} className="border-b border-line/60 last:border-0">
                        {editingId === s.id ? (
                          <td colSpan={6} className="px-6 py-4">
                            <div className="grid gap-3 sm:grid-cols-3">
                              <label className="text-xs font-bold text-ink/60">
                                ₹/hour
                                <input value={editForm.pricePerHour} onChange={(e) => setEditForm({ ...editForm, pricePerHour: e.target.value })} className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm" />
                              </label>
                              <label className="text-xs font-bold text-ink/60">
                                ₹/day (blank = none)
                                <input value={editForm.pricePerDay} onChange={(e) => setEditForm({ ...editForm, pricePerDay: e.target.value })} className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm" />
                              </label>
                              <label className="text-xs font-bold text-ink/60 sm:col-span-1">
                                Description
                                <input value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm" />
                              </label>
                            </div>
                            <div className="mt-3 flex gap-2">
                              <button onClick={() => saveEdit(s.id)} className="rounded-lg bg-brand px-4 py-1.5 text-xs font-extrabold text-card">Save</button>
                              <button onClick={() => setEditingId(null)} className="rounded-lg border border-line px-4 py-1.5 text-xs font-bold">Cancel</button>
                            </div>
                          </td>
                        ) : (
                          <>
                            <td className="px-6 py-3.5">
                              <p className="font-bold">{s.title}</p>
                              <p className="text-xs text-ink/70">{s.area}</p>
                            </td>
                            <td className="px-4 py-3.5 capitalize">{s.type}</td>
                            <td className="px-4 py-3.5 font-bold">₹{s.pricePerHour}</td>
                            <td className="px-4 py-3.5">★ {s.rating}</td>
                            <td className="px-4 py-3.5">
                              <button
                                onClick={() => toggleSpace(s)}
                                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                                  s.available ? "bg-free/15 text-free" : "bg-busy/20 text-busy"
                                }`}
                              >
                                {s.available ? "Live" : "Paused"}
                              </button>
                            </td>
                            <td className="px-4 py-3.5">
                              <button onClick={() => startEdit(s)} className="rounded-lg border border-line px-3 py-1 text-xs font-bold hover:border-brand/50">Edit</button>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function OwnerDashboardDemo() {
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
          only. Persistent earnings arrive with the database backend.
        </p>

        {/* stats */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Listings" value={String(stats.listings)} hint="Across the demo city" />
          <StatCard label="Active bookings" value={String(stats.activeBookings)} hint="Confirmed + pending" />
          <StatCard label="Est. earnings" value={`₹${stats.earnings.toLocaleString("en-IN")}`} hint="80% of amounts collected on your spaces" />
          <StatCard label="Avg. rating" value={stats.avgRating} hint="Across all spaces" />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <EarningsChart bookings={mk.bookings} />

          {/* booking requests */}
          <div className="rounded-2xl border border-line bg-card p-6 shadow-card">
            <h3 className="font-extrabold">Booking requests</h3>
            {mk.bookings.length === 0 ? (
              <p className="mt-4 text-sm text-ink/70">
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
                    <p className="mt-1 text-xs text-ink/70">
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
                            className="rounded-md bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-500/20"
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
            <span className="text-xs text-ink/70">{mk.spaces.length} total</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs tracking-wide text-ink/70 uppercase">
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
                        <p className="text-xs text-ink/70">{s.area}</p>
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
                          <span className="rounded-full bg-ink/10 px-3 py-1 text-xs font-bold text-ink/70">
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

        <p className="mt-8 text-center text-xs text-ink/60">
          SpareBay owner demo — authentication, payouts and persistent analytics
          ship with the database backend.
        </p>
      </div>
    </main>
  );
}
