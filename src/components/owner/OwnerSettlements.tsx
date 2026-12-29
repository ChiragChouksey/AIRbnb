"use client";

import { useOwnerSettlements, type OwnerSettlement } from "@/lib/useOwnerData";
import { usePlatformMode } from "@/lib/client-api";
import { fmtDateTime } from "@/lib/useAccountData";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-700",
  eligible: "bg-blue-500/15 text-blue-600",
  processing: "bg-accent/20 text-ink",
  settled: "bg-free/15 text-free",
  failed: "bg-red-500/15 text-red-600",
  on_hold: "bg-ink/10 text-ink/60",
};

export function OwnerSettlements() {
  const platform = usePlatformMode();
  const { settlements, error } = useOwnerSettlements();

  if (!platform.ready) return <p className="font-extrabold text-ink/60">Loading…</p>;
  if (!platform.dbEnabled) {
    return (
      <DemoNote>
        Settlements are a live-mode feature — they track real bank payouts against completed bookings once the database and payments are configured.
      </DemoNote>
    );
  }
  if (error) return <p className="font-bold text-red-500">{error}</p>;

  const list = settlements ?? [];
  const totals = list.reduce(
    (acc, s) => {
      const amt = Number(s.amount);
      acc.total += amt;
      if (s.status === "settled") acc.settled += amt;
      if (["pending", "eligible", "processing"].includes(s.status)) acc.inFlight += amt;
      return acc;
    },
    { total: 0, settled: 0, inFlight: 0 }
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Allocated to settle" value={`₹${totals.total.toLocaleString("en-IN")}`} />
        <Stat label="In flight" value={`₹${totals.inFlight.toLocaleString("en-IN")}`} hint="Pending / eligible / processing" />
        <Stat label="Paid out" value={`₹${totals.settled.toLocaleString("en-IN")}`} hint="Confirmed bank settlements" />
      </div>

      <section className="rounded-2xl border border-line bg-card shadow-card">
        <div className="border-b border-line p-6 pb-4">
          <h3 className="font-extrabold">Settlement history</h3>
          <p className="text-xs text-ink/60">
            Allocations become payouts only after the SpareBay team settles them — this is not an automated bank transfer.
          </p>
        </div>
        {list.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink/60">
            No settlements yet. They are generated automatically once bookings are completed and eligible for payout.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs tracking-wide text-ink/60 uppercase">
                  <th className="px-6 py-3 font-bold">Booking</th>
                  <th className="px-4 py-3 font-bold">Space</th>
                  <th className="px-4 py-3 font-bold">Amount</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Reference</th>
                  <th className="px-4 py-3 font-bold">Settled</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s: OwnerSettlement) => (
                  <tr key={s.id} className="border-b border-line/60 last:border-0">
                    <td className="px-6 py-3 font-mono text-xs font-bold">#{s.bookingId.slice(0, 8).toUpperCase()}</td>
                    <td className="max-w-44 truncate px-4 py-3 font-semibold">{s.spaceTitle}</td>
                    <td className="px-4 py-3 font-extrabold">₹{Number(s.amount).toLocaleString("en-IN")}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold capitalize ${STATUS_STYLE[s.status] ?? "bg-ink/10"}`}>
                        {s.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{s.reference ?? "—"}</td>
                    <td className="px-4 py-3 text-xs text-ink/60">{s.settledAt ? fmtDateTime(s.settledAt) : "—"}</td>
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

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
      <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/60">{hint}</p>}
    </div>
  );
}

function DemoNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
      <p className="text-3xl">🏦</p>
      <p className="mt-2 text-sm text-ink/60">{children}</p>
    </div>
  );
}
