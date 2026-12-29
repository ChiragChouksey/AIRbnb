"use client";

import { useState } from "react";
import Link from "next/link";
import { useOwnerData } from "@/lib/useOwnerData";
import { useMarketplace } from "@/lib/useMarketplace";
import { usePlatformMode } from "@/lib/client-api";
import type { ParkingSpace } from "@/lib/types";

export function OwnerListings() {
  const platform = usePlatformMode();
  if (!platform.ready) return <p className="font-extrabold text-ink/60">Loading…</p>;
  if (!platform.dbEnabled) return <OwnerListingsDemo />;
  return <OwnerListingsLive />;
}

function OwnerListingsLive() {
  const { data, loading, error, reload } = useOwnerData();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (loading) return <p className="font-extrabold text-ink/60">Loading listings…</p>;
  if (error) return <p className="font-bold text-red-500">{error}</p>;
  if (!data) return null;

  async function toggle(s: ParkingSpace) {
    setBusyId(s.id);
    await fetch(`/api/listings/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available: !s.available }),
    });
    setBusyId(null);
    void reload();
  }

  async function remove(s: ParkingSpace) {
    if (!window.confirm(`Delete “${s.title}”? This cannot be undone.`)) return;
    setBusyId(s.id);
    setNotice(null);
    const r = await fetch(`/api/listings/${s.id}`, { method: "DELETE" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setNotice(d.error ?? "Could not delete listing");
    setBusyId(null);
    void reload();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink/60">{data.spaces.length} listing{data.spaces.length === 1 ? "" : "s"}</p>
        <Link href="/owner/listings/new" className="rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card transition hover:brightness-110">
          + Add parking space
        </Link>
      </div>
      {notice && <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600">{notice}</p>}

      {data.spaces.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-12 text-center">
          <p className="text-4xl">🅿️</p>
          <p className="mt-3 font-extrabold">No listings yet</p>
          <p className="mt-1 text-sm text-ink/60">Publish your first space and start earning.</p>
          <Link href="/owner/listings/new" className="mt-4 inline-block rounded-xl bg-brand px-5 py-3 text-sm font-extrabold text-card">Add parking space</Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-card shadow-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs tracking-wide text-ink/60 uppercase">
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
                      <td className="px-6 py-3.5">
                        <p className="font-bold">{s.title}</p>
                        <p className="text-xs text-ink/60">{s.area}{s.address ? ` · ${s.address}` : ""}</p>
                      </td>
                      <td className="px-4 py-3.5 capitalize">{s.type}</td>
                      <td className="px-4 py-3.5 font-bold">₹{s.pricePerHour}</td>
                      <td className="px-4 py-3.5">★ {s.rating}</td>
                      <td className="px-4 py-3.5">
                        <button
                          onClick={() => toggle(s)}
                          disabled={busyId === s.id}
                          className={`rounded-full px-3 py-1 text-xs font-extrabold ${s.available ? "bg-free/15 text-free" : "bg-busy/20 text-busy"}`}
                        >
                          {s.available ? "Live" : "Paused"}
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-1.5">
                          <Link href={`/owner/listings/${s.id}/edit`} className="rounded-lg border border-line px-3 py-1 text-xs font-bold hover:border-brand/50">Edit</Link>
                          <button onClick={() => remove(s)} disabled={busyId === s.id} className="rounded-lg border border-red-500/40 px-3 py-1 text-xs font-bold text-red-600 hover:bg-red-500/10 disabled:opacity-50">Delete</button>
                        </div>
                      </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function OwnerListingsDemo() {
  const mk = useMarketplace();
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-700">
        Demo mode — listings you create are stored in this browser only.
      </p>
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink/60">{mk.spaces.length} demo listings</p>
        <Link href="/owner/listings/new" className="rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">+ Add parking space</Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {mk.spaces.map((s) => (
          <li key={s.id} className="rounded-2xl border border-line bg-card p-4 shadow-card">
            <p className="font-extrabold">{s.title}</p>
            <p className="text-xs text-ink/60">{s.area} · ₹{s.pricePerHour}/hr · ★ {s.rating}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
