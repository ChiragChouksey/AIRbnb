"use client";

import { useState } from "react";
import type { Marketplace } from "@/lib/useMarketplace";
import type { SpaceType, VehicleType } from "@/lib/types";
import { Reveal } from "./Reveal";

const TYPES: { id: SpaceType; label: string }[] = [
  { id: "garage", label: "Garage" },
  { id: "driveway", label: "Driveway" },
  { id: "lot", label: "Parking lot" },
  { id: "street", label: "Street bay" },
  { id: "basement", label: "Basement" },
  { id: "rooftop", label: "Rooftop" },
];

const VEHICLES: VehicleType[] = ["car", "two-wheeler", "ev", "accessible"];

export function ListSpace({ mk }: { mk: Marketplace }) {
  const [form, setForm] = useState({
    title: "",
    type: "garage" as SpaceType,
    price: "",
    address: "",
    area: "",
    vehicles: ["car"] as VehicleType[],
  });
  const [done, setDone] = useState(false);

  function toggleVehicle(v: VehicleType) {
    setForm((f) => ({
      ...f,
      vehicles: f.vehicles.includes(v)
        ? f.vehicles.filter((x) => x !== v)
        : [...f.vehicles, v],
    }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const price = Number(form.price);
    if (!form.title || !price || form.vehicles.length === 0) return;
    mk.addSpace({
      id: `custom-${Date.now().toString(36)}`,
      title: form.title,
      description: "Listed by a SpareBay owner. Details shared after booking.",
      type: form.type,
      vehicle: form.vehicles,
      pricePerHour: price,
      pricePerDay: Math.round(price * 7),
      address: form.address || "Address shared after booking",
      area: form.area || "Your neighbourhood",
      city: "Mumbai",
      distanceKm: 2.5,
      amenities: [],
      rating: 5.0,
      reviewCount: 0,
      available: true,
    });
    setDone(true);
    setForm({ ...form, title: "", price: "", address: "", area: "" });
    setTimeout(() => setDone(false), 4000);
  }

  const input =
    "mt-1 w-full rounded-lg border border-ink/15 bg-bg px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none";
  const label = "block text-xs font-bold tracking-wide text-ink/60 uppercase";

  return (
    <section id="list" className="px-6 py-24 md:px-[6vw]">
      <div className="grid gap-10 lg:grid-cols-2">
        <Reveal>
        <div>
          <p className="text-sm font-bold tracking-widest text-brand uppercase">
            For owners
          </p>
          <h2 className="mt-2 text-4xl font-extrabold tracking-tight md:text-5xl">
            Turn an empty spot into income.
          </h2>
          <p className="mt-4 max-w-md text-ink/60">
            List your driveway, garage, or lot in minutes. Set your hourly rate,
            choose when it&rsquo;s available, and get paid after each completed
            booking. SpareBay keeps a 10% service commission — you see the exact
            split before every reservation.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-ink/70">
            <li className="flex gap-3">
              <span className="font-extrabold text-free">✓</span> You set the
              price and availability windows
            </li>
            <li className="flex gap-3">
              <span className="font-extrabold text-free">✓</span> Transparent
              commission shown upfront
            </li>
            <li className="flex gap-3">
              <span className="font-extrabold text-free">✓</span> Payouts after
              trip completion (demo: instant ledger)
            </li>
          </ul>
          {done && (
            <p className="mt-4 rounded-lg bg-free/15 px-4 py-2 text-sm font-bold text-free">
              Space listed! It now appears in the marketplace above.
            </p>
          )}
        </div>
        </Reveal>

        <Reveal delay={120}>
        <form
          onSubmit={submit}
          className="rounded-2xl border border-ink/10 bg-card p-7 shadow-xl"
        >
          <h3 className="text-xl font-extrabold">List your space</h3>
          <p className="mb-5 text-xs text-ink/50">
            Demo mode — listings are saved in this browser only.
          </p>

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
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value as SpaceType })
                }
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
                  className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize transition-colors ${
                    form.vehicles.includes(v)
                      ? "bg-brand text-card"
                      : "bg-bg text-ink/60 border border-ink/10"
                  }`}
                >
                  {v.replace("-", " ")}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="mt-6 w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card shadow-lg transition-transform hover:scale-[1.02]"
          >
            Publish listing
          </button>
        </form>
        </Reveal>
      </div>
    </section>
  );
}
