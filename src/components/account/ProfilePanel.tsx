"use client";

import { useState } from "react";
import { useAccountData } from "@/lib/useAccountData";
import { usePlatformMode } from "@/lib/client-api";

export function ProfilePanel() {
  const platform = usePlatformMode();
  const { profile, loading, error, reload } = useAccountData();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: "", phone: "" });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (loading) return <p className="font-extrabold text-ink/60">Loading profile…</p>;
  if (error || !profile) return <p className="font-bold text-red-500">{error ?? "Profile unavailable"}</p>;

  async function save() {
    setSaveError(null);
    const r = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (r.ok) {
      setEditing(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      void reload();
    } else {
      const d = await r.json().catch(() => ({}));
      setSaveError(d.error ?? "Could not save");
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold">Profile</h2>
          {editing ? (
            <div className="flex gap-2">
              <button onClick={() => setEditing(false)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold">Cancel</button>
              <button onClick={save} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-extrabold text-card">Save</button>
            </div>
          ) : (
            <button
              onClick={() => {
                setForm({ fullName: profile.fullName ?? profile.name ?? "", phone: profile.phone ?? "" });
                setEditing(true);
              }}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold hover:border-brand/50"
            >
              Edit
            </button>
          )}
        </div>
        {editing ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-ink/60">
              Full name
              <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand" />
            </label>
            <label className="text-xs font-bold text-ink/60">
              Phone
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand" />
            </label>
          </div>
        ) : (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-bold text-ink/60">Name</dt><dd className="font-bold">{profile.fullName || profile.name}</dd></div>
            <div><dt className="text-xs font-bold text-ink/60">Email</dt><dd className="font-bold">{profile.email}</dd></div>
            <div><dt className="text-xs font-bold text-ink/60">Phone</dt><dd className="font-bold">{profile.phone ?? "—"}</dd></div>
            <div><dt className="text-xs font-bold text-ink/60">Member since</dt><dd className="font-bold">{profile.memberSince ? new Date(profile.memberSince).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : "—"}</dd></div>
          </dl>
        )}
        {saveError && <p className="mt-3 text-xs font-bold text-red-500">{saveError}</p>}
        {saved && <p className="mt-3 text-xs font-bold text-free">Profile saved ✓</p>}
      </section>

      <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
        <h2 className="font-extrabold">Account</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs font-bold text-ink/60">Role</dt><dd className="font-bold capitalize">{profile.role}</dd></div>
          <div><dt className="text-xs font-bold text-ink/60">Active mode</dt><dd className="font-bold capitalize">{profile.activeMode ?? "driver"}</dd></div>
          <div><dt className="text-xs font-bold text-ink/60">Email verified</dt><dd className="font-bold">{profile.emailVerified ? "✓ Verified" : "Pending"}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-ink/60">
          One account powers both experiences — use the mode switcher in the sidebar to move
          between driver and owner dashboards. Your bookings, listings and history are preserved.
        </p>
        {!platform.dbEnabled && (
          <p className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-700">
            Demo mode — accounts activate once the database is configured.
          </p>
        )}
      </section>
    </div>
  );
}
