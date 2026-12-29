"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { usePlatformMode, mapApiBooking, type DisplayBooking } from "@/lib/client-api";
import { useMarketplace } from "@/lib/useMarketplace";
import { useRewards } from "@/lib/useRewards";
import type { Booking } from "@/lib/types";

const STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-blue-500/15 text-blue-600",
  pending: "bg-amber-500/15 text-amber-700",
  completed: "bg-free/15 text-free",
  cancelled: "bg-red-500/15 text-red-600",
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function DriverDashboard() {
  const platform = usePlatformMode();
  const { data: session, isPending } = authClient.useSession();

  if (!platform.ready || isPending) {
    return <main className="flex min-h-screen items-center justify-center bg-bg"><p className="font-extrabold text-ink/60">Loading…</p></main>;
  }
  if (platform.dbEnabled) {
    if (!session?.user) return <LoginPrompt />;
    return <DriverDashboardLive />;
  }
  return <DriverDashboardDemo />;
}

function LoginPrompt() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-5">
      <div className="max-w-md rounded-3xl border border-line bg-card p-10 text-center shadow-card">
        <h1 className="text-2xl font-extrabold">Your SpareBay account</h1>
        <p className="mt-2 text-sm text-ink/60">Sign in to see bookings, payments and loyalty progress.</p>
        <Link href="/login" className="mt-6 inline-block rounded-xl bg-brand px-6 py-3 text-sm font-extrabold text-card transition hover:brightness-110">
          Sign in
        </Link>
      </div>
    </main>
  );
}

/* ── Live dashboard ─────────────────────────────────────────── */

interface Profile {
  name: string; email: string; role: string;
  fullName: string | null; phone: string | null;
  memberSince: string | null; emailVerified: boolean;
}

function DriverDashboardLive() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bookings, setBookings] = useState<DisplayBooking[]>([]);
  const [rewards, setRewards] = useState<{ completedBookings?: number; completedCount?: number; vouchers?: unknown[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: "", phone: "" });
  const [saved, setSaved] = useState(false);
  const [notifications, setNotifications] = useState<{ id: string; type: string; title: string; body: string; read: boolean; createdAt: string }[]>([]);
  const [receiptFor, setReceiptFor] = useState<DisplayBooking | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [p, b, r, n] = await Promise.all([
        fetch("/api/profile").then((x) => x.json()),
        fetch("/api/bookings").then((x) => x.json()),
        fetch("/api/rewards").then((x) => x.json()),
        fetch("/api/notifications").then((x) => x.json()),
      ]);
      if (p.error) throw new Error(p.error);
      setProfile(p);
      setForm({ fullName: p.fullName ?? p.name ?? "", phone: p.phone ?? "" });
      setBookings((b.bookings ?? []).map(mapApiBooking));
      setRewards(r.error ? null : r);
      setNotifications(n.notifications ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  async function saveProfile() {
    const r = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (r.ok) { setEditing(false); setSaved(true); setTimeout(() => setSaved(false), 2000); void load(); }
  }

  const upcoming = useMemo(() => bookings.filter((b) => b.status === "confirmed" || b.status === "pending"), [bookings]);
  const past = useMemo(() => bookings.filter((b) => b.status === "completed" || b.status === "cancelled"), [bookings]);
  const totalSpent = useMemo(() => past.filter((b) => b.status === "completed").reduce((s, b) => s + b.subtotal, 0), [past]);
  const unread = notifications.filter((n) => !n.read).length;

  async function markAllRead() {
    await fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    setNotifications((ns) => ns.map((n) => ({ ...n, read: true })));
  }

  if (error) return <main className="min-h-screen bg-bg px-5 py-16 text-center"><p className="font-bold text-red-500">{error}</p></main>;
  if (!profile) return <main className="flex min-h-screen items-center justify-center bg-bg"><p className="font-extrabold text-ink/60">Loading your dashboard…</p></main>;

  return (
    <main className="min-h-screen bg-bg px-5 py-8 md:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center gap-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight">Spare<span className="text-brand">Bay</span></Link>
          <span className="rounded-full bg-free/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-free">Driver dashboard · live</span>
          <div className="ml-auto flex gap-2">
            <Link href="/rewards" className="rounded-lg border border-line bg-card px-4 py-2 text-sm font-bold transition hover:border-brand/50">Rewards</Link>
            <button onClick={() => authClient.signOut({}).then(() => router.push("/"))} className="rounded-lg border border-line bg-card px-4 py-2 text-sm font-bold transition hover:border-red-500/50">Sign out</button>
          </div>
        </header>

        <h1 className="mt-8 text-3xl font-extrabold tracking-tight md:text-4xl">{profile.fullName || profile.name}</h1>
        <p className="mt-1 text-sm text-ink/60">{profile.email} · {profile.role} · member since {profile.memberSince ? new Date(profile.memberSince).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : "—"}</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Stat label="Upcoming" value={String(upcoming.length)} />
          <Stat label="Completed" value={String(past.filter((b) => b.status === "completed").length)} />
          <Stat label="Total spent" value={`₹${totalSpent.toLocaleString("en-IN")}`} />
        </div>

        <section className="mt-8 rounded-2xl border border-line bg-card p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold">Profile</h2>
            {editing ? (
              <div className="flex gap-2">
                <button onClick={() => setEditing(false)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold">Cancel</button>
                <button onClick={saveProfile} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-extrabold text-card">Save</button>
              </div>
            ) : (
              <button onClick={() => setEditing(true)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold hover:border-brand/50">Edit</button>
            )}
          </div>
          {editing ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Full name" className="rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand" />
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand" />
            </div>
          ) : (
            <p className="mt-2 text-sm text-ink/60">{profile.fullName ?? "—"} · {profile.phone ?? "No phone added"} {saved && <span className="ml-2 font-bold text-free">Saved ✓</span>}</p>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-line bg-card p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold">Notifications</h2>
            {unread > 0 && (
              <button onClick={markAllRead} className="text-xs font-extrabold text-brand hover:underline">
                Mark all read ({unread})
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">No notifications yet.</p>
          ) : (
            <ul className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id} className={`rounded-xl border px-4 py-3 ${n.read ? "border-line/60 opacity-70" : "border-brand/40 bg-brand/5"}`}>
                  <p className="text-sm font-bold">{n.title}</p>
                  <p className="text-xs text-ink/60">{n.body}</p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink/50">{fmtDate(n.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-line bg-card p-6 shadow-card">
          <h2 className="font-extrabold">Booking history</h2>
          {bookings.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">No bookings yet. <Link href="/#list" className="font-bold text-brand">Find parking →</Link></p>
          ) : (
            <ul className="mt-4 space-y-2">
              {[...upcoming, ...past].map((b) => (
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

        <section className="mt-6 rounded-2xl border border-line bg-card p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold">Loyalty & vouchers</h2>
            <Link href="/rewards" className="text-xs font-extrabold text-brand">Open rewards →</Link>
          </div>
          <p className="mt-2 text-sm text-ink/60">
            {(rewards?.completedBookings ?? rewards?.completedCount ?? 0)} completed bookings · {Array.isArray(rewards?.vouchers) ? rewards.vouchers.length : 0} vouchers earned.
          </p>
        </section>
      </div>

      {receiptFor && (
        <ReceiptModal booking={receiptFor} profile={profile} onClose={() => setReceiptFor(null)} />
      )}
    </main>
  );
}

const PAY_STYLE: Record<string, string> = {
  captured: "bg-free/15 text-free",
  authorized: "bg-blue-500/15 text-blue-600",
  created: "bg-amber-500/15 text-amber-700",
  failed: "bg-red-500/15 text-red-600",
  refunded: "bg-ink/10 text-ink/60",
};

function BookingRow({ b, open, onToggle, onReceipt }: { b: DisplayBooking; open: boolean; onToggle: () => void; onReceipt: () => void }) {
  const ref = b.id.slice(0, 8).toUpperCase();
  return (
    <li className="rounded-xl border border-line">
      <button onClick={onToggle} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{b.spaceTitle ?? b.spaceId} <span className="ml-1 font-mono text-[10px] text-ink/50">#{ref}</span></p>
          <p className="text-xs text-ink/60">{b.spaceAddress ?? ""} {b.date} {b.startTime}–{b.endTime}</p>
        </div>
        {b.loyaltyDiscount > 0 && <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-extrabold text-brand">−₹{b.loyaltyDiscount} loyalty</span>}
        <span className="text-sm font-extrabold">₹{b.subtotal}</span>
        {b.paymentStatus && (
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${PAY_STYLE[b.paymentStatus] ?? "bg-ink/10"}`}>
            {b.paymentStatus}
          </span>
        )}
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${STATUS_STYLE[b.status] ?? "bg-ink/10"}`}>{b.status}</span>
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
          <button onClick={onReceipt} className="mt-3 rounded-lg border border-line px-3 py-1.5 text-xs font-bold hover:border-brand/50">
            View / print receipt
          </button>
        </div>
      )}
    </li>
  );
}

function ReceiptModal({ booking: b, profile, onClose }: { booking: DisplayBooking; profile: Profile; onClose: () => void }) {
  const ref = b.id.slice(0, 8).toUpperCase();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div id="sb-receipt" className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-card" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-lg font-extrabold">Spare<span className="text-brand">Bay</span></p>
          <button onClick={onClose} className="text-ink/60 hover:text-ink">✕</button>
        </div>
        <p className="mt-1 text-xs text-ink/60">Booking receipt · #{ref}</p>
        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-ink/60">Customer</dt><dd className="font-bold">{profile.fullName || profile.name} · {profile.email}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">Space</dt><dd className="font-bold">{b.spaceTitle ?? b.spaceId}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">When</dt><dd className="font-bold">{b.date} {b.startTime}–{b.endTime}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">Owner charge</dt><dd>₹{b.ownerCharge}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">Platform markup</dt><dd>₹{b.markup}</dd></div>
          {b.loyaltyDiscount > 0 && <div className="flex justify-between text-brand"><dt>Loyalty discount</dt><dd>−₹{b.loyaltyDiscount}</dd></div>}
          <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold"><dt>Total paid</dt><dd>₹{b.subtotal}</dd></div>
          <div className="flex justify-between text-xs text-ink/60"><dt>Owner allocation (80%)</dt><dd>₹{b.ownerPayout}</dd></div>
          <div className="flex justify-between text-xs text-ink/60"><dt>SpareBay allocation (20%)</dt><dd>₹{b.platformRevenue}</dd></div>
          <div className="flex justify-between text-xs text-ink/60"><dt>Payment</dt><dd className="capitalize">{b.paymentStatus ?? "sandbox"}{b.razorpayPaymentId ? ` · ${b.razorpayPaymentId}` : ""}</dd></div>
        </dl>
        <div className="mt-5 flex gap-2">
          <button onClick={() => window.print()} className="flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-card">Print</button>
          <button onClick={onClose} className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold">Close</button>
        </div>
      </div>
    </div>
  );
}

/* ── Demo dashboard (no DB configured) ──────────────────────── */

function DriverDashboardDemo() {
  const { bookings } = useMarketplace();
  const rewards = useRewards(bookings);
  const mine = useMemo(() => bookings.filter((b: Booking) => b.status !== "pending"), [bookings]);
  return (
    <main className="min-h-screen bg-bg px-5 py-8 md:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center gap-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight">Spare<span className="text-brand">Bay</span></Link>
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-amber-600">Demo mode</span>
          <Link href="/login" className="ml-auto rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">Sign in</Link>
        </header>
        <h1 className="mt-8 text-3xl font-extrabold tracking-tight">Driver dashboard</h1>
        <p className="mt-2 text-sm text-ink/60">Demo data — connect the database for your real account.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Stat label="Bookings" value={String(mine.length)} />
          <Stat label="Completed" value={String(rewards.completedCount)} />
          <Stat label="Vouchers" value={String(rewards.vouchers.length)} />
        </div>
        <section className="mt-6 rounded-2xl border border-line bg-card p-6 shadow-card">
          <h2 className="font-extrabold">Recent bookings</h2>
          <ul className="mt-4 space-y-2">
            {mine.slice(0, 10).map((b) => (
              <li key={b.id} className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm">
                <span className="font-bold">{b.spaceId}</span>
                <span className="text-ink/60">{b.date} {b.startTime}–{b.endTime}</span>
                <span className="font-extrabold">₹{b.subtotal}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${STATUS_STYLE[b.status]}`}>{b.status}</span>
              </li>
            ))}
            {mine.length === 0 && <li className="text-sm text-ink/60">No bookings yet.</li>}
          </ul>
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
      <p className="text-xs font-extrabold uppercase tracking-wide text-ink/60">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
    </div>
  );
}
