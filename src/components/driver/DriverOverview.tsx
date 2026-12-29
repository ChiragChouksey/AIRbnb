"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useDriverData } from "@/lib/useDriverData";
import { useAccountData, type AccountProfile, type DisplayBooking } from "@/lib/useAccountData";
import { useMarketplace } from "@/lib/useMarketplace";
import { useRewards } from "@/lib/useRewards";
import { usePlatformMode } from "@/lib/client-api";
import { BookingRow, ReceiptModal } from "./BookingsShared";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
      <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/60">{hint}</p>}
    </div>
  );
}

export function DriverOverview() {
  const platform = usePlatformMode();
  const { profile } = useAccountData();

  if (!platform.ready) return <p className="font-extrabold text-ink/60">Loading…</p>;
  if (!platform.dbEnabled) return <DriverOverviewDemo />;
  return <DriverOverviewLive profile={profile} />;
}

function DriverOverviewLive({ profile }: { profile: AccountProfile | null }) {
  const { bookings, rewards, loading, error } = useDriverData();
  const [openId, setOpenId] = useState<string | null>(null);
  const [receiptFor, setReceiptFor] = useState<DisplayBooking | null>(null);

  const upcoming = useMemo(() => bookings.filter((b) => b.status === "confirmed" || b.status === "pending"), [bookings]);
  const completed = useMemo(() => bookings.filter((b) => b.status === "completed").length, [bookings]);
  const spent = useMemo(() => bookings.filter((b) => b.status === "completed").reduce((s, b) => s + b.subtotal, 0), [bookings]);
  const vouchers = Array.isArray(rewards?.vouchers) ? rewards.vouchers.length : 0;

  if (loading) return <p className="font-extrabold text-ink/60">Loading your dashboard…</p>;
  if (error) return <p className="font-bold text-red-500">{error}</p>;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">
          Welcome back{profile?.fullName || profile?.name ? `, ${profile.fullName || profile.name}` : ""}
        </h2>
        <p className="mt-1 text-sm text-ink/60">Here&apos;s what&apos;s happening with your parking.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Upcoming" value={String(upcoming.length)} />
        <Stat label="Completed" value={String(completed)} />
        <Stat label="Total spent" value={`₹${spent.toLocaleString("en-IN")}`} />
        <Stat label="Vouchers" value={String(vouchers)} hint="See Rewards" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold">Upcoming bookings</h3>
            <Link href="/driver/bookings" className="text-xs font-extrabold text-brand hover:underline">View all</Link>
          </div>
          {upcoming.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-line p-6 text-center">
              <p className="font-bold">No upcoming bookings</p>
              <Link href="/driver/explore" className="mt-2 inline-block rounded-lg bg-brand px-4 py-2 text-xs font-extrabold text-card">Find parking →</Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-2">
              {upcoming.slice(0, 4).map((b) => (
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
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
            <h3 className="font-extrabold">Loyalty progress</h3>
            <p className="mt-2 text-sm text-ink/60">
              {completed} completed booking{completed === 1 ? "" : "s"}
              {typeof rewards?.nextDiscountRate === "number" && rewards.nextDiscountRate > 0 && (
                <> — your next booking earns <strong className="text-brand">{Math.round(rewards.nextDiscountRate * 100)}% off</strong></>
              )}
            </p>
            <Link href="/driver/rewards" className="mt-3 inline-block text-xs font-extrabold text-brand hover:underline">Open rewards →</Link>
          </section>
          <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
            <h3 className="font-extrabold">Quick search</h3>
            <p className="mt-2 text-sm text-ink/60">Find a verified space near you in seconds.</p>
            <Link href="/driver/explore" className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 text-xs font-extrabold text-card transition hover:brightness-110">Explore parking</Link>
          </section>
        </div>
      </div>

      {receiptFor && profile && <ReceiptModal booking={receiptFor} profile={profile} onClose={() => setReceiptFor(null)} />}
    </div>
  );
}

function DriverOverviewDemo() {
  const { bookings } = useMarketplace();
  const rewards = useRewards(bookings);
  const mine = useMemo(() => bookings.filter((b) => b.status !== "pending"), [bookings]);
  const upcoming = mine.filter((b) => b.status === "confirmed");
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">Welcome back</h2>
        <p className="mt-1 text-sm text-ink/60">Demo mode — bookings made in this browser only.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Upcoming" value={String(upcoming.length)} />
        <Stat label="Completed" value={String(rewards.completedCount)} />
        <Stat label="Total spent" value={`₹${mine.filter((b) => b.status === "completed").reduce((s, b) => s + b.subtotal, 0).toLocaleString("en-IN")}`} />
        <Stat label="Vouchers" value={String(rewards.vouchers.length)} />
      </div>
      <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
        <h3 className="font-extrabold">Recent bookings</h3>
        <ul className="mt-4 space-y-2">
          {mine.slice(0, 6).map((b) => (
            <li key={b.id} className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm">
              <span className="font-bold">{b.spaceId}</span>
              <span className="text-ink/60">{b.date} {b.startTime}–{b.endTime}</span>
              <span className="font-extrabold">₹{b.subtotal}</span>
              <span className="rounded-full bg-free/15 px-2.5 py-0.5 text-[11px] font-extrabold capitalize text-free">{b.status}</span>
            </li>
          ))}
          {mine.length === 0 && <li className="text-sm text-ink/60">No bookings yet — <Link href="/driver/explore" className="font-bold text-brand">find parking</Link>.</li>}
        </ul>
      </section>
    </div>
  );
}
