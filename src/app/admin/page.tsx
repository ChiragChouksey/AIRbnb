"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DEFAULT_LOYALTY_CONFIG, type LoyaltyConfig, type MilestoneRule } from "@/lib/rewardsConfig";
import { REWARDS_CONFIG_KEY } from "@/lib/useMarketplace";
import { authClient } from "@/lib/auth-client";
import { usePlatformMode } from "@/lib/client-api";

interface ServerMilestone {
  id: string;
  key: string;
  cyclePosition: number;
  voucherBrand: string;
  voucherValue: number | null;
  expiryDays: number | null;
  demo: boolean;
  active: boolean;
}

function serverToConfig(c: {
  cycleLength: number;
  discountSchedule: Record<string, number>;
  markupRate: number;
  enabled: boolean;
  vouchersEnabled: boolean;
}, milestones: ServerMilestone[]): LoyaltyConfig {
  return {
    enabled: c.enabled,
    cycleLength: c.cycleLength,
    discountByCyclePosition: Object.fromEntries(
      Object.entries(c.discountSchedule).map(([k, v]) => [Number(k), v])
    ),
    vouchersEnabled: c.vouchersEnabled,
    milestones: milestones
      .filter((m) => m.active)
      .sort((a, b) => a.cyclePosition - b.cyclePosition)
      .map<MilestoneRule>((m) => ({
        key: m.key,
        cyclePosition: m.cyclePosition,
        label: `${m.key}% of cycle`,
        voucher: {
          brand: m.voucherBrand,
          value: m.voucherValue,
          currency: "INR",
          expiryDays: m.expiryDays ?? 90,
          demo: true,
        },
      })),
  };
}

function loadOverride(): Partial<LoyaltyConfig> | null {
  try {
    const raw = localStorage.getItem(REWARDS_CONFIG_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

interface AdminUser {
  id: string; name: string | null; email: string; emailVerified: boolean;
  createdAt: string; role: string | null; phone: string | null; suspended: boolean;
}
interface AdminSettlement {
  id: string; bookingId: string; ownerId: string; amount: string; status: string;
  reference: string | null; settledAt: string | null; notes: string | null; createdAt: string;
  ownerEmail: string; spaceTitle: string; customerTotal: string; bookingStatus: string;
}
interface AdminEmail {
  id: string; toEmail: string; template: string; subject: string; status: string;
  resendId: string | null; bookingId: string | null; createdAt: string; updatedAt: string;
}
interface AdminBooking {
  id: string; status: string; startTime: string; endTime: string;
  customerTotal: string; ownerPayout: string; platformRevenue: string;
  loyaltyDiscount: string; settlementStatus: string; createdAt: string;
  spaceTitle: string; customerEmail: string;
}
interface AdminPayment {
  id: string; status: string; amount: string; method: string | null;
  razorpayPaymentId: string | null; createdAt: string;
  bookingStatus: string; customerTotal: string; spaceTitle: string; customerEmail: string;
}
interface AdminStats {
  users: { drivers: number; owners: number; admins: number; accounts: number };
  spaces: { total: number; live: number };
  bookings: { total: number; pending: number; confirmed: number; completed: number; cancelled: number; customerVolume: string; ownerAllocations: string; platformRevenue: string; discounts: string };
  payments: { total: number; captured: number; failed: number; volume: string };
  commissions: { net: string; rows: number };
  vouchers: { total: number; redeemed: number };
}

export default function AdminPage() {
  const [cfg, setCfg] = useState<LoyaltyConfig>(DEFAULT_LOYALTY_CONFIG);
  const [saved, setSaved] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [liveAdmin, setLiveAdmin] = useState(false);
  const [serverMilestones, setServerMilestones] = useState<ServerMilestone[]>([]);
  const [serverMarkup, setServerMarkup] = useState(0.25);
  const [ops, setOps] = useState<{
    stats: AdminStats | null;
    bookings: AdminBooking[];
    payments: AdminPayment[];
    users: AdminUser[];
    settlements: AdminSettlement[];
    emails: AdminEmail[];
  } | null>(null);
  const [userQuery, setUserQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [bookingFilter, setBookingFilter] = useState("all");
  const platform = usePlatformMode();
  const { data: session } = authClient.useSession();

  useEffect(() => {
    const id = setTimeout(() => {
      setCfg({ ...DEFAULT_LOYALTY_CONFIG, ...(loadOverride() ?? {}) });
      setHydrated(true);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  // Live mode: admin role + DB → load server config
  useEffect(() => {
    if (!platform.dbEnabled || !session?.user) return;
    fetch("/api/admin/config")
      .then(async (r) => {
        if (!r.ok) return;
        const d = await r.json();
        setServerMilestones(d.milestones ?? []);
        setServerMarkup(Number(d.config.markupRate));
        setCfg(serverToConfig(d.config, d.milestones ?? []));
        setLiveAdmin(true);
        // Platform operations data (admin-only endpoints)
        Promise.all([
          fetch("/api/admin/stats").then((r) => (r.ok ? r.json() : null)),
          fetch("/api/admin/bookings").then((r) => (r.ok ? r.json() : { bookings: [] })),
          fetch("/api/admin/payments").then((r) => (r.ok ? r.json() : { payments: [] })),
          fetch("/api/admin/users").then((r) => (r.ok ? r.json() : { users: [] })),
          fetch("/api/admin/settlements").then((r) => (r.ok ? r.json() : { settlements: [] })),
          fetch("/api/admin/emails?limit=100").then((r) => (r.ok ? r.json() : { emails: [] })),
        ]).then(([stats, b, p, u, st, em]) =>
          setOps({
            stats,
            bookings: b.bookings ?? [],
            payments: p.payments ?? [],
            users: u.users ?? [],
            settlements: st.settlements ?? [],
            emails: em.emails ?? [],
          })
        ).catch(() => {});
      })
      .catch(() => {});
  }, [platform.dbEnabled, session?.user]);

  async function setUserRole(id: string, role: string) {
    await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    setOps((o) => o && { ...o, users: o.users.map((u) => (u.id === id ? { ...u, role } : u)) });
  }

  async function toggleSuspend(u: AdminUser) {
    await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suspended: !u.suspended }),
    });
    setOps((o) => o && { ...o, users: o.users.map((x) => (x.id === u.id ? { ...x, suspended: !u.suspended } : x)) });
  }

  async function settlementAction(id: string, status: string, reference?: string) {
    await fetch(`/api/admin/settlements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, ...(reference ? { reference } : {}) }),
    });
    const st = await fetch("/api/admin/settlements").then((r) => (r.ok ? r.json() : { settlements: [] }));
    setOps((o) => o && { ...o, settlements: st.settlements ?? [] });
  }

  async function generateSettlements() {
    await fetch("/api/admin/settlements", { method: "POST" });
    const st = await fetch("/api/admin/settlements").then((r) => (r.ok ? r.json() : { settlements: [] }));
    setOps((o) => o && { ...o, settlements: st.settlements ?? [] });
  }

  const filteredUsers = (ops?.users ?? []).filter((u) => {
    const q = userQuery.toLowerCase();
    const matchQ = !q || (u.email ?? "").toLowerCase().includes(q) || (u.name ?? "").toLowerCase().includes(q);
    const matchR = roleFilter === "all" || (u.role ?? "driver") === roleFilter;
    return matchQ && matchR;
  });
  const filteredBookings = (ops?.bookings ?? []).filter((b) => bookingFilter === "all" || b.status === bookingFilter);

  function update(patch: Partial<LoyaltyConfig>) {
    setCfg((c) => ({ ...c, ...patch }));
    setSaved(false);
  }

  function updateDiscount(pos: number, pct: number) {
    const next = { ...cfg.discountByCyclePosition };
    if (pct <= 0) delete next[pos];
    else next[pos] = pct / 100;
    update({ discountByCyclePosition: next });
  }

  function updateMilestone(index: number, cyclePosition: number) {
    const milestones = cfg.milestones.map((m, i) =>
      i === index ? { ...m, cyclePosition } : m
    );
    update({ milestones });
  }

  async function save() {
    if (liveAdmin) {
      // Push config + milestone positions to the database
      await fetch("/api/admin/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cycleLength: cfg.cycleLength,
          discountSchedule: Object.fromEntries(
            Object.entries(cfg.discountByCyclePosition).map(([k, v]) => [String(k), v])
          ),
          markupRate: serverMarkup,
          enabled: cfg.enabled,
          vouchersEnabled: cfg.vouchersEnabled,
        }),
      });
      // milestone positions: match by key → PATCH changed rows
      await Promise.all(
        cfg.milestones.map(async (m) => {
          const srv = serverMilestones.find((s) => s.key === m.key);
          if (srv && srv.cyclePosition !== m.cyclePosition) {
            await fetch(`/api/admin/milestones/${srv.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ cyclePosition: m.cyclePosition }),
            });
          }
        })
      );
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      return;
    }
    // Persist only the delta from defaults
    const delta: Partial<LoyaltyConfig> = {};
    (Object.keys(cfg) as (keyof LoyaltyConfig)[]).forEach((k) => {
      if (JSON.stringify(cfg[k]) !== JSON.stringify(DEFAULT_LOYALTY_CONFIG[k])) {
        // @ts-expect-error keyed assignment
        delta[k] = cfg[k];
      }
    });
    localStorage.setItem(REWARDS_CONFIG_KEY, JSON.stringify(delta));
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  function reset() {
    if (!liveAdmin) {
      localStorage.removeItem(REWARDS_CONFIG_KEY);
      setCfg(DEFAULT_LOYALTY_CONFIG);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const input =
    "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";
  const label = "block text-xs font-extrabold tracking-wide text-ink/60 uppercase";

  if (!hydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/60">Loading admin…</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg px-5 py-8 md:px-10">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center gap-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight">
            Spare<span className="text-brand">Bay</span>
          </Link>
          <span className={`rounded-full px-3 py-1 text-xs font-extrabold tracking-wide uppercase ${
            liveAdmin ? "bg-free/15 text-free" : "bg-red-500/15 text-red-600"
          }`}>
            {liveAdmin ? "Admin · live database" : "Admin · demo — not access-controlled yet"}
          </span>
          <div className="ml-auto flex gap-2">
            <Link href="/rewards" className="rounded-lg border border-line bg-card px-4 py-2 text-sm font-bold">
              Rewards preview
            </Link>
            <Link href="/" className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-card">
              View site
            </Link>
          </div>
        </header>

        <h1 className="mt-8 text-3xl font-extrabold tracking-tight">Rewards configuration</h1>
        <p className="mt-2 text-ink/70">
          {liveAdmin
            ? "Editing the live loyalty configuration in Neon — changes apply to all customers immediately."
            : "Loyalty cycle, discount schedule and milestone voucher rules. Changes save to this browser until database admin access is enabled."}
        </p>

        <div className="mt-8 space-y-6">
          {/* ── Platform operations (live admin only) ── */}
          {liveAdmin && ops?.stats && (
            <>
              <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
                <h2 className="font-extrabold">Platform overview</h2>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Users", ops.stats.users.accounts],
                    ["Live listings", `${ops.stats.spaces.live}/${ops.stats.spaces.total}`],
                    ["Bookings", ops.stats.bookings.total],
                    ["Vouchers issued", ops.stats.vouchers.total],
                  ].map(([l, v]) => (
                    <div key={l as string} className="rounded-xl border border-line p-3">
                      <p className="text-[10px] font-extrabold uppercase tracking-wide text-ink/60">{l}</p>
                      <p className="mt-1 text-xl font-extrabold">{v}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Customer volume", `₹${Number(ops.stats.bookings.customerVolume).toLocaleString("en-IN")}`],
                    ["Owner allocations", `₹${Number(ops.stats.bookings.ownerAllocations).toLocaleString("en-IN")}`],
                    ["Platform revenue", `₹${Number(ops.stats.bookings.platformRevenue).toLocaleString("en-IN")}`],
                    ["Loyalty discounts", `₹${Number(ops.stats.bookings.discounts).toLocaleString("en-IN")}`],
                    ["Payments captured", `${ops.stats.payments.captured} · ₹${Number(ops.stats.payments.volume).toLocaleString("en-IN")}`],
                    ["Payments failed", String(ops.stats.payments.failed)],
                    ["Commission ledger", `₹${Number(ops.stats.commissions.net).toLocaleString("en-IN")}`],
                    ["Vouchers redeemed", `${ops.stats.vouchers.redeemed}/${ops.stats.vouchers.total}`],
                  ].map(([l, v]) => (
                    <div key={l as string} className="rounded-xl bg-bg/60 p-3">
                      <p className="text-[10px] font-extrabold uppercase tracking-wide text-ink/60">{l}</p>
                      <p className="mt-1 text-sm font-extrabold">{v}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-extrabold">Users & roles</h2>
                  <input
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="Search name or email…"
                    className="ml-auto w-56 rounded-lg border border-line bg-bg px-3 py-1.5 text-xs"
                  />
                  <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="rounded-lg border border-line bg-bg px-2 py-1.5 text-xs font-bold">
                    {["all", "driver", "owner", "admin"].map((r) => <option key={r} value={r}>{r === "all" ? "All roles" : r}</option>)}
                  </select>
                </div>
                <div className="mt-4 max-h-80 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[10px] font-extrabold uppercase tracking-wide text-ink/60"><th className="pb-2">User</th><th className="pb-2">Role</th><th className="pb-2">Status</th><th className="pb-2">Joined</th></tr></thead>
                    <tbody>
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="border-t border-line/60">
                          <td className="py-2 pr-3"><p className="font-bold">{u.name ?? u.email}</p><p className="text-xs text-ink/60">{u.email}</p></td>
                          <td className="py-2">
                            <select
                              value={u.role ?? "driver"}
                              onChange={(e) => void setUserRole(u.id, e.target.value)}
                              className="rounded-lg border border-line bg-bg px-2 py-1 text-xs font-bold"
                            >
                              {["driver", "owner", "admin"].map((r) => <option key={r} value={r}>{r}</option>)}
                            </select>
                          </td>
                          <td className="py-2">
                            <button
                              onClick={() => void toggleSuspend(u)}
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${u.suspended ? "bg-red-500/15 text-red-600" : "bg-free/15 text-free"}`}
                            >
                              {u.suspended ? "Suspended" : "Active"}
                            </button>
                          </td>
                          <td className="py-2 text-xs text-ink/60">{new Date(u.createdAt).toLocaleDateString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
                <div className="flex items-center gap-3">
                  <h2 className="font-extrabold">Recent bookings</h2>
                  <select value={bookingFilter} onChange={(e) => setBookingFilter(e.target.value)} className="ml-auto rounded-lg border border-line bg-bg px-2 py-1.5 text-xs font-bold">
                    {["all", "pending", "confirmed", "completed", "cancelled", "expired"].map((s) => <option key={s} value={s}>{s === "all" ? "All statuses" : s}</option>)}
                  </select>
                </div>
                <div className="mt-4 max-h-80 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[10px] font-extrabold uppercase tracking-wide text-ink/60"><th className="pb-2">Customer</th><th className="pb-2">Space</th><th className="pb-2">Total</th><th className="pb-2">Split (O/P)</th><th className="pb-2">Status</th></tr></thead>
                    <tbody>
                      {filteredBookings.slice(0, 50).map((b) => (
                        <tr key={b.id} className="border-t border-line/60">
                          <td className="py-2 pr-3 text-xs">{b.customerEmail}</td>
                          <td className="py-2 pr-3">{b.spaceTitle}</td>
                          <td className="py-2 pr-3 font-bold">₹{Number(b.customerTotal).toLocaleString("en-IN")}</td>
                          <td className="py-2 pr-3 text-xs text-ink/60">₹{Number(b.ownerPayout).toFixed(0)} / ₹{Number(b.platformRevenue).toFixed(0)}</td>
                          <td className="py-2"><span className="rounded-full bg-ink/10 px-2 py-0.5 text-[10px] font-extrabold capitalize">{b.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
                <h2 className="font-extrabold">Payments</h2>
                <div className="mt-4 max-h-80 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[10px] font-extrabold uppercase tracking-wide text-ink/60"><th className="pb-2">Customer</th><th className="pb-2">Amount</th><th className="pb-2">Method</th><th className="pb-2">Status</th><th className="pb-2">Date</th></tr></thead>
                    <tbody>
                      {ops.payments.slice(0, 50).map((p) => (
                        <tr key={p.id} className="border-t border-line/60">
                          <td className="py-2 pr-3 text-xs">{p.customerEmail}<br /><span className="text-ink/50">{p.spaceTitle}</span></td>
                          <td className="py-2 pr-3 font-bold">₹{Number(p.amount).toLocaleString("en-IN")}</td>
                          <td className="py-2 pr-3 text-xs uppercase">{p.method ?? "—"}</td>
                          <td className="py-2"><span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${p.status === "captured" ? "bg-free/15 text-free" : p.status === "failed" ? "bg-red-500/15 text-red-600" : "bg-amber-500/15 text-amber-700"}`}>{p.status}</span></td>
                          <td className="py-2 text-xs text-ink/60">{new Date(p.createdAt).toLocaleDateString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
                <div className="flex items-center gap-3">
                  <div>
                    <h2 className="font-extrabold">Owner settlements</h2>
                    <p className="mt-0.5 text-xs text-ink/60">Allocated ≠ paid out — bank transfers are tracked manually here.</p>
                  </div>
                  <button onClick={() => void generateSettlements()} className="ml-auto rounded-lg bg-brand px-3 py-1.5 text-xs font-extrabold text-card">
                    Scan for eligible
                  </button>
                </div>
                <div className="mt-4 max-h-80 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[10px] font-extrabold uppercase tracking-wide text-ink/60"><th className="pb-2">Owner</th><th className="pb-2">Space</th><th className="pb-2">Amount</th><th className="pb-2">Status</th><th className="pb-2">Actions</th></tr></thead>
                    <tbody>
                      {ops.settlements.slice(0, 50).map((s) => (
                        <tr key={s.id} className="border-t border-line/60">
                          <td className="py-2 pr-3 text-xs">{s.ownerEmail}</td>
                          <td className="py-2 pr-3">{s.spaceTitle}</td>
                          <td className="py-2 pr-3 font-bold">₹{Number(s.amount).toLocaleString("en-IN")}</td>
                          <td className="py-2">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold capitalize ${s.status === "settled" ? "bg-free/15 text-free" : s.status === "failed" ? "bg-red-500/15 text-red-600" : s.status === "on_hold" ? "bg-ink/15" : "bg-amber-500/15 text-amber-700"}`}>{s.status.replace("_", " ")}</span>
                            {s.reference && <p className="mt-0.5 font-mono text-[9px] text-ink/50">{s.reference}</p>}
                          </td>
                          <td className="py-2">
                            <div className="flex gap-1">
                              {s.status === "eligible" && <button onClick={() => void settlementAction(s.id, "processing")} className="rounded-md bg-blue-500/15 px-2 py-1 text-[10px] font-bold text-blue-600">Process</button>}
                              {(s.status === "eligible" || s.status === "processing") && <button onClick={() => { const ref = window.prompt("Settlement reference (UTR/txn):"); if (ref !== null) void settlementAction(s.id, "settled", ref); }} className="rounded-md bg-free/15 px-2 py-1 text-[10px] font-bold text-free">Settle</button>}
                              {s.status !== "settled" && s.status !== "failed" && <button onClick={() => void settlementAction(s.id, "on_hold")} className="rounded-md bg-ink/10 px-2 py-1 text-[10px] font-bold">Hold</button>}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {ops.settlements.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-xs text-ink/60">No settlements yet — click “Scan for eligible”.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
                <h2 className="font-extrabold">Email delivery log</h2>
                <p className="mt-0.5 text-xs text-ink/60">Resend delivery events update status via webhook. OTP bodies are never stored.</p>
                <div className="mt-4 max-h-72 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[10px] font-extrabold uppercase tracking-wide text-ink/60"><th className="pb-2">To</th><th className="pb-2">Template</th><th className="pb-2">Status</th><th className="pb-2">Sent</th></tr></thead>
                    <tbody>
                      {ops.emails.slice(0, 50).map((e) => (
                        <tr key={e.id} className="border-t border-line/60">
                          <td className="py-2 pr-3 text-xs">{e.toEmail}</td>
                          <td className="py-2 pr-3 text-xs">{e.template}</td>
                          <td className="py-2"><span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${e.status === "delivered" || e.status === "sent" ? "bg-free/15 text-free" : e.status === "failed" || e.status === "bounced" ? "bg-red-500/15 text-red-600" : "bg-amber-500/15 text-amber-700"}`}>{e.status}</span></td>
                          <td className="py-2 text-xs text-ink/60">{new Date(e.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                        </tr>
                      ))}
                      {ops.emails.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-xs text-ink/60">No emails logged yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* master toggles */}
          <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
            <h2 className="font-extrabold">Master switches</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {(
                [
                  ["enabled", "Loyalty discounts", "Booking-count discount cycle"],
                  ["vouchersEnabled", "Gift vouchers", "Milestone voucher issuance"],
                ] as const
              ).map(([key, title, hint]) => (
                <button
                  key={key}
                  onClick={() => update({ [key]: !cfg[key] })}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    cfg[key] ? "border-free/50 bg-free/5" : "border-line opacity-60"
                  }`}
                >
                  <p className="font-extrabold">{title}</p>
                  <p className="mt-1 text-xs text-ink/60">{hint}</p>
                  <p className={`mt-2 text-xs font-extrabold uppercase ${cfg[key] ? "text-free" : "text-ink/50"}`}>
                    {cfg[key] ? "● Enabled" : "○ Disabled"}
                  </p>
                </button>
              ))}
              <div className="rounded-xl border border-line p-4">
                <label className={label}>Cycle length (bookings)</label>
                <input
                  type="number"
                  min={2}
                  max={52}
                  value={cfg.cycleLength}
                  onChange={(e) => update({ cycleLength: Math.max(2, Number(e.target.value) || 10) })}
                  className={`${input} mt-1.5`}
                />
              </div>
            </div>
          </section>

          {/* discount schedule */}
          <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
            <h2 className="font-extrabold">Discount schedule</h2>
            <p className="mt-1 text-sm text-ink/60">
              Discount % applied to the customer-facing price at each cycle position. The discounted amount is then shared 80/20 between owner and platform.
            </p>
            <div className="mt-4 grid grid-cols-5 gap-3 sm:grid-cols-10">
              {Array.from({ length: cfg.cycleLength }, (_, i) => i + 1).map((pos) => (
                <label key={pos} className="text-center">
                  <span className="text-[10px] font-extrabold text-ink/60">#{pos}</span>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={Math.round((cfg.discountByCyclePosition[pos] ?? 0) * 100)}
                    onChange={(e) => updateDiscount(pos, Number(e.target.value) || 0)}
                    className={`${input} mt-1 px-1 text-center`}
                  />
                </label>
              ))}
            </div>
          </section>

          {/* milestones */}
          <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
            <h2 className="font-extrabold">Milestone vouchers</h2>
            <p className="mt-1 text-sm text-ink/60">
              Cycle position at which each gift voucher is issued (25% → position ~3 of 10, etc.).
            </p>
            <div className="mt-4 space-y-3">
              {cfg.milestones.map((m, i) => (
                <div key={m.key} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-4">
                  <span className="rounded-lg bg-accent/20 px-3 py-1.5 text-sm font-extrabold">{m.key}%</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{m.voucher.brand}</p>
                    <p className="text-xs text-ink/60">
                      {m.voucher.value ? `₹${m.voucher.value}` : "value set by partner"} · expires {m.voucher.expiryDays}d after issue · {m.voucher.demo ? "demo voucher" : "live"}
                    </p>
                  </div>
                  <label className="w-28">
                    <span className="text-[10px] font-bold text-ink/60">AT POSITION</span>
                    <input
                      type="number"
                      min={1}
                      max={cfg.cycleLength}
                      value={m.cyclePosition}
                      onChange={(e) => updateMilestone(i, Number(e.target.value) || 1)}
                      className={`${input} mt-1`}
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          {/* promo budget note */}
          <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
            <h2 className="font-extrabold">Promo budget</h2>
            <p className="mt-2 text-sm text-ink/60">
              The customer-facing price is discounted first, then the
              collected amount is shared 80% to the owner and 20% to
              SpareBay. A hard promo-budget cap (max discount spend per month)
              is configured server-side in production and is not yet exposed
              in this demo.
            </p>
          </section>
        </div>

        <div className="mt-8 flex items-center gap-3">
          <button
            onClick={save}
            className="rounded-xl bg-brand px-6 py-3 font-extrabold text-card transition-colors hover:brightness-110"
          >
            {saved ? "Saved ✓" : "Save configuration"}
          </button>
          <button
            onClick={reset}
            className="rounded-xl border border-line bg-card px-6 py-3 font-bold transition-colors hover:border-red-400"
          >
            Reset to defaults
          </button>
        </div>
      </div>
    </main>
  );
}
