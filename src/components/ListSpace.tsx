"use client";

import { useState } from "react";
import type { Marketplace } from "@/lib/useMarketplace";
import type { SpaceType, SpotSize, VehicleType } from "@/lib/types";
import { authClient } from "@/lib/auth-client";
import { usePlatformMode } from "@/lib/client-api";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const TYPES: { id: SpaceType; label: string }[] = [
  { id: "garage", label: "Garage" },
  { id: "driveway", label: "Driveway" },
  { id: "lot", label: "Parking lot" },
  { id: "street", label: "Street bay" },
  { id: "basement", label: "Basement" },
  { id: "rooftop", label: "Rooftop" },
];

const VEHICLES: VehicleType[] = ["car", "two-wheeler", "ev", "accessible"];
const SIZES: { id: SpotSize; label: string; hint: string }[] = [
  { id: "compact", label: "Compact", hint: "Hatchbacks & bikes" },
  { id: "standard", label: "Standard", hint: "Sedans & SUVs" },
  { id: "large", label: "Large", hint: "Big SUVs & vans" },
];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const EMPTY_FORM = {
  title: "",
  type: "garage" as SpaceType,
  price: "",
  dailyPrice: "",
  address: "",
  area: "",
  vehicles: ["car"] as VehicleType[],
  size: "standard" as SpotSize,
  days: [] as number[], // empty = every day
  openTime: "",
  closeTime: "",
  photos: ["", "", ""] as string[],
};

export function ListSpace({ mk }: { mk: Marketplace }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data: session } = authClient.useSession();
  const platform = usePlatformMode();
  const liveMode = platform.dbEnabled && !!session?.user;

  function toggleVehicle(v: VehicleType) {
    setForm((f) => ({
      ...f,
      vehicles: f.vehicles.includes(v)
        ? f.vehicles.filter((x) => x !== v)
        : [...f.vehicles, v],
    }));
  }

  function toggleDay(d: number) {
    setForm((f) => ({
      ...f,
      days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort(),
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const price = Number(form.price);
    if (!form.title || !price || form.vehicles.length === 0) return;
    const photos = form.photos.map((p) => p.trim()).filter(Boolean);
    setError(null);

    if (liveMode) {
      setBusy(true);
      try {
        const res = await fetch("/api/listings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: form.title,
            description: "Fresh listing — quiet spot, easy access. Details shared after booking.",
            type: form.type,
            vehicleTypes: form.vehicles,
            pricePerHour: price,
            pricePerDay: form.dailyPrice ? Number(form.dailyPrice) : null,
            address: form.address || "Address shared after booking",
            area: form.area || "Your neighbourhood",
            city: "Mumbai",
            distanceKm: 2.5,
            amenities: photos.length ? ["Photos provided"] : [],
            photos,
            spotSize: form.size,
            availableDays: form.days,
            openTime: form.openTime || null,
            closeTime: form.closeTime || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error === "Insufficient permissions"
            ? "Your account needs the owner role to list spaces — ask an admin to promote it."
            : (data.error ?? "Could not create listing"));
          return;
        }
      } finally {
        setBusy(false);
      }
      setDone(true);
      setForm(EMPTY_FORM);
      setTimeout(() => setDone(false), 4000);
      document.getElementById("market")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    mk.addSpace({
      id: `custom-${Date.now().toString(36)}`,
      title: form.title,
      description:
        "Fresh listing — quiet spot, easy access. Details and access instructions are shared after booking.",
      type: form.type,
      vehicle: form.vehicles,
      pricePerHour: price,
      pricePerDay: form.dailyPrice ? Number(form.dailyPrice) : Math.round(price * 7),
      address: form.address || "Address shared after booking",
      area: form.area || "Your neighbourhood",
      city: "Mumbai",
      distanceKm: 2.5,
      amenities: photos.length ? ["Photos provided"] : [],
      rating: 5.0,
      reviewCount: 0,
      available: true,
      photos: photos.length ? photos : undefined,
      spotSize: form.size,
      availableDays: form.days.length ? form.days : undefined,
      openTime: form.openTime || undefined,
      closeTime: form.closeTime || undefined,
      owner: {
        name: "You",
        since: "2026",
        rating: 5.0,
        trips: 0,
        responseTime: "Demo",
        verified: false,
      },
    });
    setDone(true);
    setForm(EMPTY_FORM);
    setTimeout(() => setDone(false), 4000);
    document.getElementById("market")?.scrollIntoView({ behavior: "smooth" });
  }

  const input =
    "mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-2.5 text-sm text-ink focus:border-brand focus:outline-none";
  const label = "block text-xs font-extrabold tracking-wide text-ink/60 uppercase";

  return (
    <section id="list" className="bg-bg px-5 py-24 md:px-[6vw]">
      <div className="grid gap-10 lg:grid-cols-2">
        <Reveal>
          <SectionHeading
            eyebrow="For owners"
            title="Turn an empty spot into income."
            subtitle="List your driveway, garage, or lot in minutes. Set your rate, availability and hours — drivers book instantly, you earn after each completed trip. SpareBay adds a transparent 25% platform markup on your base price, shown upfront on every booking."
          />
          <ul className="mt-8 space-y-4">
            {[
              ["You set the price and availability windows", "Hourly or daily rates, open hours, and the days you're free."],
              ["Transparent pricing, always", "The exact owner payout is displayed before any booking confirms."],
              ["Payouts after trip completion", "Money moves when the parking session is marked complete."],
              ["Photos build trust", "Add up to 3 photos so drivers know exactly what they're booking."],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-4">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-free/15 font-extrabold text-free">
                  ✓
                </span>
                <div>
                  <p className="font-bold">{t}</p>
                  <p className="text-sm text-ink/60">{d}</p>
                </div>
              </li>
            ))}
          </ul>
          {done && (
            <p className="mt-6 rounded-xl bg-free/15 px-4 py-3 text-sm font-bold text-free">
              Space listed! It now appears in the marketplace — manage it from the{" "}
              <a href="/owner" className="underline">owner dashboard</a>.
            </p>
          )}
        </Reveal>

        <Reveal delay={120}>
          <form
            onSubmit={submit}
            className="rounded-3xl border border-line bg-card p-7 shadow-lift md:p-8"
          >
            <h3 className="text-xl font-extrabold">List your space</h3>
            <p className="mb-6 text-xs text-ink/70">
              {liveMode
                ? "Live mode — this listing is saved to your account in the database."
                : "Demo mode — listings are saved in this browser only. Sign in as an owner to publish to the live marketplace."}
            </p>
            {error && (
              <p className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600">
                {error}
              </p>
            )}

            <label className={label}>
              Title
              <input
                required
                maxLength={48}
                placeholder="e.g. Basement bay, Tower B"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={input}
              />
            </label>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className={label}>
                Type
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as SpaceType })}
                  className={input}
                >
                  {TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={label}>
                Spot size
                <select
                  value={form.size}
                  onChange={(e) => setForm({ ...form, size: e.target.value as SpotSize })}
                  className={input}
                >
                  {SIZES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} — {s.hint}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className={label}>
                ₹ / hour
                <input
                  required
                  type="number"
                  min={1}
                  placeholder="40"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className={input}
                />
              </label>
              <label className={label}>
                ₹ / day <span className="normal-case opacity-60">(optional)</span>
                <input
                  type="number"
                  min={1}
                  placeholder="300"
                  value={form.dailyPrice}
                  onChange={(e) => setForm({ ...form, dailyPrice: e.target.value })}
                  className={input}
                />
              </label>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className={label}>
                Opens at
                <input
                  type="time"
                  value={form.openTime}
                  onChange={(e) => setForm({ ...form, openTime: e.target.value })}
                  className={input}
                />
              </label>
              <label className={label}>
                Closes at
                <input
                  type="time"
                  value={form.closeTime}
                  onChange={(e) => setForm({ ...form, closeTime: e.target.value })}
                  className={input}
                />
              </label>
            </div>

            <label className={`${label} mt-4`}>
              Address
              <input
                placeholder="Street, building, landmark"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={input}
              />
            </label>
            <label className={`${label} mt-4`}>
              Area / neighbourhood
              <input
                placeholder="e.g. Bandra West"
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className={input}
              />
            </label>

            <div className={label}>
              Accepts
              <div className="mt-2 flex flex-wrap gap-2">
                {VEHICLES.map((v) => (
                  <button
                    type="button"
                    key={v}
                    onClick={() => toggleVehicle(v)}
                    className={`rounded-full px-3.5 py-2 text-xs font-bold capitalize transition-colors ${
                      form.vehicles.includes(v)
                        ? "bg-brand text-card"
                        : "border border-line bg-bg text-ink/60 hover:border-brand/50"
                    }`}
                  >
                    {v.replace("-", " ")}
                  </button>
                ))}
              </div>
            </div>

            <div className={label}>
              Available days
              <div className="mt-2 flex flex-wrap gap-2">
                {DAYS.map((d, i) => (
                  <button
                    type="button"
                    key={d}
                    onClick={() => toggleDay(i)}
                    className={`h-9 w-11 rounded-lg text-xs font-extrabold transition-colors ${
                      form.days.length === 0 || form.days.includes(i)
                        ? "bg-brand text-card"
                        : "border border-line bg-bg text-ink/60"
                    }`}
                    title={form.days.length === 0 ? "Every day (default)" : undefined}
                  >
                    {d[0]}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-ink/60">
                {form.days.length === 0 ? "All days selected" : `${form.days.length} day(s) selected`}
              </p>
            </div>

            <div className={label}>
              Photos <span className="normal-case opacity-60">(up to 3, image URLs)</span>
              <div className="mt-2 space-y-2">
                {form.photos.map((p, i) => (
                  <input
                    key={i}
                    type="url"
                    placeholder={`Photo ${i + 1} URL`}
                    value={p}
                    onChange={(e) => {
                      const photos = [...form.photos];
                      photos[i] = e.target.value;
                      setForm({ ...form, photos });
                    }}
                    className={input}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-7 w-full rounded-xl bg-brand px-5 py-4 font-extrabold text-card shadow-lg transition-all hover:scale-[1.01] hover:brightness-110 disabled:opacity-50"
            >
              {busy ? "Publishing…" : "Publish listing"}
            </button>
          </form>
        </Reveal>
      </div>
    </section>
  );
}
