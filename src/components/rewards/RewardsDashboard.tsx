"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { useMarketplace } from "@/lib/useMarketplace";
import { useRewards } from "@/lib/useRewards";
import { bookingsUntilNextDiscount, discountLabel, cycleNumber } from "@/lib/rewards";
import { authClient } from "@/lib/auth-client";
import { usePlatformMode, mapApiBooking } from "@/lib/client-api";

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-card p-6 shadow-card ${className}`}>
      {children}
    </div>
  );
}

export function RewardsDashboard() {
  const platform = usePlatformMode();
  const { data: session } = authClient.useSession();

  if (!platform.ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/60">Loading…</p>
      </main>
    );
  }
  if (platform.dbEnabled && session?.user) return <RewardsDashboardLive />;
  return <RewardsDashboardDemo />;
}

/* ---------------- Live (DB-backed) rewards dashboard ---------------- */

interface LiveRewards {
  completedBookings: number;
  cycleLength: number;
  cycleNumber: number;
  positionInCycle: number;
  doneThrough: number;
  nextDiscountRate: number;
  discountSchedule: Record<string, number>;
  vouchersEnabled: boolean;
  milestones: {
    key: string;
    cyclePosition: number;
    voucherBrand: string;
    voucherValue: number | null;
    expiryDays: number | null;
    demo: boolean;
    reached: boolean;
    issued: boolean;
  }[];
  vouchers: {
    id: string;
    milestoneKey: string;
    brand: string;
    value: string | null;
    status: string;
    demo: boolean;
    issuedAt: string;
    expiresAt: string | null;
  }[];
}

function RewardsDashboardLive() {
  const [data, setData] = useState<LiveRewards | null>(null);
  const [bookings, setBookings] = useState<ReturnType<typeof mapApiBooking>[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    fetch("/api/rewards")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Failed to load rewards");
        setData(d);
      })
      .catch((e) => setError(e.message));
    fetch("/api/bookings")
      .then((r) => r.json())
      .then((d) => setBookings(((d.bookings ?? []) as Record<string, unknown>[]).map(mapApiBooking)))
      .catch(() => {});
  };

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
     
  }, []);

  async function redeem(id: string) {
    await fetch(`/api/vouchers/${id}/redeem`, { method: "POST" });
    load();
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-5">
        <p className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 font-semibold text-red-600">{error}</p>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/60">Loading rewards…</p>
      </main>
    );
  }

  const completed = data.completedBookings;
  const len = data.cycleLength;
  const doneThrough = data.doneThrough;
  const progress = (doneThrough / len) * 100;
  const activeVouchers = data.vouchers.filter((v) => v.status === "active");

  return (
    <main className="min-h-screen bg-bg px-5 py-8 md:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center gap-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight">
            Spare<span className="text-brand">Bay</span>
          </Link>
          <span className="rounded-full bg-free/15 px-3 py-1 text-xs font-extrabold tracking-wide text-free uppercase">
            Rewards · live
          </span>
          <div className="ml-auto flex gap-2">
            <Link href="/#market" className="rounded-lg border border-line bg-card px-4 py-2 text-sm font-bold transition-colors hover:border-brand/50">
              Book parking
            </Link>
          </div>
        </header>

        <h1 className="mt-8 text-3xl font-extrabold tracking-tight md:text-4xl">SpareBay Rewards</h1>
        <p className="mt-2 text-ink/70">
          Loyalty discounts and milestone gift vouchers — counted from your real completed bookings.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Completed bookings", value: String(completed), hint: "Counted once each" },
            { label: "Cycle position", value: `${data.positionInCycle}/${len}`, hint: `Cycle #${data.cycleNumber}` },
            { label: "Current discount", value: data.nextDiscountRate > 0 ? discountLabel(data.nextDiscountRate) : "—", hint: "On your next booking" },
            { label: "Vouchers earned", value: String(data.vouchers.length), hint: `${activeVouchers.length} active` },
          ].map((s) => (
            <Card key={s.label} className="!p-5">
              <p className="text-xs font-extrabold tracking-widest text-ink/60 uppercase">{s.label}</p>
              <p className="mt-2 text-3xl font-extrabold">{s.value}</p>
              <p className="mt-1 text-xs text-ink/60">{s.hint}</p>
            </Card>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold">Booking loyalty</h2>
              <span className="rounded-full bg-free/15 px-3 py-1 text-xs font-bold text-free">Automatic</span>
            </div>
            <p className="mt-1 text-sm text-ink/60">
              Discounts unlock at configured cycle positions, then the cycle restarts after {len} bookings.
            </p>
            <div className="mt-5">
              <div className="flex justify-between text-xs font-bold text-ink/60">
                <span>Cycle progress</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-ink/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-brand to-brand-soft"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                />
              </div>
            </div>
            <div className="mt-5 grid grid-cols-10 gap-1.5">
              {Array.from({ length: len }, (_, i) => {
                const p = i + 1;
                const rate = data.discountSchedule[String(p)] ?? 0;
                const done = p <= doneThrough;
                const isNext = p === doneThrough + 1;
                return (
                  <div
                    key={p}
                    title={`Booking ${p}: ${rate > 0 ? `${discountLabel(rate)} off` : "no discount"}`}
                    className={`flex aspect-square items-center justify-center rounded-lg text-[10px] font-extrabold ${
                      rate > 0
                        ? done
                          ? "bg-free text-white"
                          : isNext
                            ? "bg-accent text-ink"
                            : "bg-accent/25 text-ink/70"
                        : done
                          ? "bg-ink/15 text-ink/50"
                          : "bg-ink/5 text-ink/40"
                    }`}
                  >
                    {rate > 0 ? discountLabel(rate) : p}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-ink/60">
              {data.nextDiscountRate > 0
                ? `Your next booking gets ${discountLabel(data.nextDiscountRate)} off — the payment is shared 80/20.`
                : "Complete more bookings to unlock your next loyalty discount."}
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold">Milestone gift rewards</h2>
              <span className="rounded-full bg-accent/20 px-3 py-1 text-xs font-bold text-ink/70">
                {data.vouchersEnabled ? "Active" : "Paused"}
              </span>
            </div>
            <p className="mt-1 text-sm text-ink/60">
              Reach configured cycle milestones to earn gift vouchers from partner brands.
            </p>
            <ul className="mt-5 space-y-3">
              {data.milestones.map((m, i) => (
                <motion.li
                  key={m.key}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className={`flex items-center gap-4 rounded-xl border p-4 ${
                    m.reached ? "border-accent/50 bg-accent/5" : "border-line opacity-60"
                  }`}
                >
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg ${m.reached ? "bg-accent/20" : "bg-ink/8"}`}>
                    {m.reached ? "🎁" : "🔒"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold">{m.key}% milestone — {m.voucherBrand}</p>
                    <p className="text-xs text-ink/60">
                      {m.reached
                        ? m.voucherValue
                          ? `₹${m.voucherValue} voucher earned`
                          : "Voucher earned"
                        : `Unlocks at cycle position ${m.cyclePosition}`}
                    </p>
                  </div>
                  {m.issued && (
                    <span className="rounded-full bg-free/15 px-2.5 py-1 text-[10px] font-extrabold text-free uppercase">Issued</span>
                  )}
                </motion.li>
              ))}
            </ul>
          </Card>
        </div>

        <Card className="mt-6">
          <h2 className="font-extrabold">Your voucher collection</h2>
          {data.vouchers.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">No vouchers yet — complete bookings to hit milestones.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {data.vouchers.map((v) => (
                <div
                  key={v.id}
                  className={`relative overflow-hidden rounded-2xl border p-5 ${
                    v.status === "active" ? "border-accent/60 bg-gradient-to-br from-accent/15 to-card" : "border-line opacity-60"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-extrabold">{v.brand}</p>
                      <p className="mt-0.5 font-mono text-xs text-ink/60">{v.id.slice(0, 8).toUpperCase()}</p>
                    </div>
                    {v.value && <p className="text-2xl font-extrabold text-brand">₹{v.value}</p>}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-ink/60">
                    <span>Expires {v.expiresAt ? new Date(v.expiresAt).toLocaleDateString("en-IN") : "—"}</span>
                    <span className="rounded-full bg-ink/10 px-2 py-0.5 font-bold uppercase">{v.status}</span>
                  </div>
                  {v.demo && (
                    <p className="mt-2 text-[10px] font-bold tracking-wide text-ink/60 uppercase">Demo voucher — partner integration pending</p>
                  )}
                  {v.status === "active" && (
                    <button
                      onClick={() => redeem(v.id)}
                      className="mt-3 w-full rounded-lg bg-brand px-3 py-2 text-xs font-extrabold text-card transition-colors hover:brightness-110"
                    >
                      Mark as redeemed (demo)
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="mt-6">
          <h2 className="font-extrabold">Booking history</h2>
          {bookings.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">No bookings yet — your trips build loyalty here.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {bookings.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-4 py-3 text-sm">
                  <div>
                    <p className="font-bold">{b.spaceId.slice(0, 8)}</p>
                    <p className="text-xs text-ink/60">{b.date} · {b.startTime}–{b.endTime}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {b.loyaltyDiscount > 0 && (
                      <span className="rounded-full bg-free/15 px-2 py-0.5 text-[10px] font-extrabold text-free uppercase">−₹{b.loyaltyDiscount} loyalty</span>
                    )}
                    <span className="font-extrabold">₹{b.subtotal}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${STATUS_BADGE[b.status] ?? "bg-ink/10"}`}>
                      {b.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}

const STATUS_BADGE: Record<string, string> = {
  completed: "bg-free/15 text-free",
  confirmed: "bg-blue-500/15 text-blue-600",
  pending: "bg-amber-500/15 text-amber-700",
  cancelled: "bg-red-500/10 text-red-600",
  expired: "bg-ink/10 text-ink/60",
};

function RewardsDashboardDemo() {
  const mk = useMarketplace();
  const rw = useRewards(mk.bookings, mk.loyaltyConfig);
  const cfg = mk.loyaltyConfig;

  const completed = mk.completedCount;
  const pos = rw.cyclePosition;
  const progress = ((completed % cfg.cycleLength) + cfg.cycleLength) % cfg.cycleLength / cfg.cycleLength;
  const nextDiscount = mk.nextDiscountRate;
  const untilNext = bookingsUntilNextDiscount(completed, cfg);

  const activeVouchers = rw.vouchers.filter((v) => v.status === "active");
  const pastVouchers = rw.vouchers.filter((v) => v.status !== "active");

  return (
    <main className="min-h-screen bg-bg px-5 py-8 md:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center gap-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight">
            Spare<span className="text-brand">Bay</span>
          </Link>
          <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-extrabold tracking-wide text-brand uppercase">
            Rewards · demo
          </span>
          <div className="ml-auto flex gap-2">
            <Link href="/#market" className="rounded-lg border border-line bg-card px-4 py-2 text-sm font-bold transition-colors hover:border-brand/50">
              Book parking
            </Link>
            <Link href="/owner" className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-card transition-colors hover:brightness-110">
              Owner dashboard
            </Link>
          </div>
        </header>

        <h1 className="mt-8 text-3xl font-extrabold tracking-tight md:text-4xl">
          SpareBay Rewards
        </h1>
        <p className="mt-2 text-ink/70">
          Loyalty discounts and milestone gift vouchers for repeat drivers.
          Demo customer — rewards are tracked locally until accounts launch.
        </p>

        {/* stat row */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Completed bookings", value: String(completed), hint: "Counted once each" },
            { label: "Cycle position", value: `${pos}/${cfg.cycleLength}`, hint: `Cycle #${cycleNumber(completed, cfg.cycleLength)}` },
            { label: "Current discount", value: nextDiscount > 0 ? discountLabel(nextDiscount) : "—", hint: "On your next booking" },
            { label: "Vouchers earned", value: String(rw.vouchers.length), hint: `${activeVouchers.length} active` },
          ].map((s) => (
            <Card key={s.label} className="!p-5">
              <p className="text-xs font-extrabold tracking-widest text-ink/60 uppercase">{s.label}</p>
              <p className="mt-2 text-3xl font-extrabold">{s.value}</p>
              <p className="mt-1 text-xs text-ink/60">{s.hint}</p>
            </Card>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* loyalty cycle */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold">Booking loyalty</h2>
              <span className="rounded-full bg-free/15 px-3 py-1 text-xs font-bold text-free">
                Automatic
              </span>
            </div>
            <p className="mt-1 text-sm text-ink/60">
              Discounts unlock at positions 4–5 (25%) and 9–10 (50%) of every{" "}
              {cfg.cycleLength}-booking cycle, then it restarts.
            </p>

            {/* cycle progress */}
            <div className="mt-5">
              <div className="flex justify-between text-xs font-bold text-ink/60">
                <span>Cycle progress</span>
                <span>{Math.round(progress * 100)}%</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-ink/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-brand to-brand-soft"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress * 100}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                />
              </div>
            </div>

            {/* 10-position cycle map */}
            <div className="mt-5 grid grid-cols-10 gap-1.5">
              {Array.from({ length: cfg.cycleLength }, (_, i) => {
                const p = i + 1;
                const rate = cfg.discountByCyclePosition[p] ?? 0;
                const doneThrough = completed % cfg.cycleLength;
                const done = p <= doneThrough;
                const isNext = p === doneThrough + 1;
                return (
                  <div
                    key={p}
                    title={`Booking ${p}: ${rate > 0 ? `${discountLabel(rate)} off` : "no discount"}`}
                    className={`flex aspect-square items-center justify-center rounded-lg text-[10px] font-extrabold ${
                      rate > 0
                        ? done
                          ? "bg-free text-white"
                          : isNext
                            ? "bg-accent text-ink animate-pulse-ring"
                            : "bg-accent/25 text-ink/70"
                        : done
                          ? "bg-ink/15 text-ink/50"
                          : "bg-ink/5 text-ink/40"
                    }`}
                  >
                    {rate > 0 ? discountLabel(rate) : p}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-ink/60">
              {nextDiscount > 0
                ? `Your next booking gets ${discountLabel(nextDiscount)} off — the payment is shared 80/20.`
                : `Complete ${untilNext} more booking${untilNext === 1 ? "" : "s"} to unlock a discount.`}
            </p>
          </Card>

          {/* milestone vouchers */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold">Milestone gift rewards</h2>
              <span className="rounded-full bg-accent/20 px-3 py-1 text-xs font-bold text-ink/70">
                {cfg.vouchersEnabled ? "Active" : "Paused"}
              </span>
            </div>
            <p className="mt-1 text-sm text-ink/60">
              Reach 25%, 50%, 75% and 100% of a cycle to earn gift vouchers from
              partner brands.
            </p>
            <ul className="mt-5 space-y-3">
              {rw.milestoneStatus.map((m, i) => (
                <motion.li
                  key={m.key}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className={`flex items-center gap-4 rounded-xl border p-4 ${
                    m.reached ? "border-accent/50 bg-accent/5" : "border-line opacity-60"
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg ${
                      m.reached ? "bg-accent/20" : "bg-ink/8"
                    }`}
                  >
                    {m.reached ? "🎁" : "🔒"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold">
                      {m.key}% milestone — {m.voucher.brand}
                    </p>
                    <p className="text-xs text-ink/60">
                      {m.reached
                        ? m.voucher.value
                          ? `₹${m.voucher.value} voucher earned`
                          : "Voucher earned"
                        : `Unlocks at cycle position ${m.cyclePosition}`}
                    </p>
                  </div>
                  {m.reached && m.issuedVoucher?.status === "active" && (
                    <span className="rounded-full bg-free/15 px-2.5 py-1 text-[10px] font-extrabold text-free uppercase">
                      Issued
                    </span>
                  )}
                </motion.li>
              ))}
            </ul>
          </Card>
        </div>

        {/* voucher collection */}
        <Card className="mt-6">
          <h2 className="font-extrabold">Your voucher collection</h2>
          {rw.vouchers.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">
              No vouchers yet — complete bookings to progress through the cycle
              and hit the 25% milestone.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {rw.vouchers.map((v) => (
                <div
                  key={v.id}
                  className={`relative overflow-hidden rounded-2xl border p-5 ${
                    v.status === "active"
                      ? "border-accent/60 bg-gradient-to-br from-accent/15 to-card"
                      : "border-line opacity-60"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-extrabold">{v.brand}</p>
                      <p className="mt-0.5 font-mono text-xs text-ink/60">{v.id}</p>
                    </div>
                    {v.value && (
                      <p className="text-2xl font-extrabold text-brand">₹{v.value}</p>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-ink/60">
                    <span>Expires {v.expiryDate}</span>
                    <span className="rounded-full bg-ink/10 px-2 py-0.5 font-bold uppercase">
                      {v.status}
                    </span>
                  </div>
                  {v.demo && (
                    <p className="mt-2 text-[10px] font-bold tracking-wide text-ink/60 uppercase">
                      Demo voucher — partner integration pending
                    </p>
                  )}
                  {v.status === "active" && (
                    <button
                      onClick={() => rw.redeemVoucher(v.id)}
                      className="mt-3 w-full rounded-lg bg-brand px-3 py-2 text-xs font-extrabold text-card transition-colors hover:brightness-110"
                    >
                      Mark as redeemed (demo)
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {pastVouchers.length > 0 && activeVouchers.length === 0 && rw.vouchers.length > 0 && null}
        </Card>

        {/* booking history */}
        <Card className="mt-6">
          <h2 className="font-extrabold">Booking history</h2>
          {mk.bookings.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">
              No bookings yet — your completed trips will build loyalty here.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {[...mk.bookings].reverse().map((b) => {
                const space = mk.spaces.find((s) => s.id === b.spaceId);
                return (
                  <li
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-bold">{space?.title ?? b.spaceId}</p>
                      <p className="text-xs text-ink/60">
                        {b.date} · {b.startTime}–{b.endTime}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {b.loyaltyDiscount > 0 && (
                        <span className="rounded-full bg-free/15 px-2 py-0.5 text-[10px] font-extrabold text-free uppercase">
                          −₹{b.loyaltyDiscount} loyalty
                        </span>
                      )}
                      <span className="font-extrabold">₹{b.subtotal}</span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                          b.status === "completed"
                            ? "bg-free/15 text-free"
                            : b.status === "cancelled"
                              ? "bg-red-500/10 text-red-600"
                              : "bg-blue-500/15 text-blue-600"
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <p className="mt-8 text-center text-xs text-ink/60">
          Demo rewards engine — loyalty rules mirror the production spec. Voucher
          brands are placeholders until partner APIs are configured; admin
          configuration lives at <Link href="/admin" className="font-bold text-brand hover:underline">/admin</Link>.
        </p>
      </div>
    </main>
  );
}
