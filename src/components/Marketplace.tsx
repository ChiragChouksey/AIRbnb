"use client";

import { useMemo, useState } from "react";
import type { Marketplace } from "@/lib/useMarketplace";
import type { ParkingSpace, VehicleType } from "@/lib/types";
import { bookingsOverlap, quoteBooking } from "@/lib/booking";
import { Reveal } from "./Reveal";

const VEHICLE_FILTERS: { id: VehicleType | "all"; label: string }[] = [
  { id: "all", label: "All vehicles" },
  { id: "car", label: "Car" },
  { id: "two-wheeler", label: "Two-wheeler" },
  { id: "ev", label: "EV" },
  { id: "accessible", label: "Accessible" },
];

function tomorrow() {
  const d = new Date(Date.now() + 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function SpaceCard({
  space,
  selected,
  onSelect,
}: {
  space: ParkingSpace;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`group rounded-2xl border p-5 text-left transition-all ${
        selected
          ? "border-brand bg-brand/10 shadow-lg"
          : "border-ink/10 bg-card hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md"
      } ${!space.available ? "opacity-60" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wide text-brand uppercase">
            {space.type} · {space.area}
          </p>
          <h3 className="mt-1 font-extrabold">{space.title}</h3>
        </div>
        <div className="text-right">
          <p className="text-xl font-extrabold">₹{space.pricePerHour}</p>
          <p className="text-xs text-ink/50">/hour</p>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-ink/60">{space.description}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-free/15 px-2 py-0.5 font-bold text-free">
          ★ {space.rating} ({space.reviewCount})
        </span>
        <span className="rounded-full bg-ink/10 px-2 py-0.5 font-semibold">
          {space.distanceKm} km away
        </span>
        {space.amenities.slice(0, 2).map((a) => (
          <span key={a} className="rounded-full bg-ink/10 px-2 py-0.5">
            {a}
          </span>
        ))}
        {!space.available && (
          <span className="rounded-full bg-busy/20 px-2 py-0.5 font-bold text-busy">
            Unavailable
          </span>
        )}
      </div>
    </button>
  );
}

function BookingPanel({
  space,
  mk,
}: {
  space: ParkingSpace;
  mk: Marketplace;
}) {
  const [date, setDate] = useState(tomorrow());
  const [from, setFrom] = useState("10:00");
  const [to, setTo] = useState("12:00");
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const draft = useMemo(
    () => ({ spaceId: space.id, date, startTime: from, endTime: to }),
    [space.id, date, from, to]
  );

  const quote = useMemo(() => quoteBooking(space, draft), [space, draft]);
  const conflict = useMemo(
    () =>
      mk.bookings.some(
        (b) =>
          b.spaceId === space.id &&
          b.status !== "cancelled" &&
          bookingsOverlap(b, draft)
      ),
    [mk.bookings, space.id, draft]
  );

  const myBookings = mk.bookingsForSpace(space.id);

  function reserve() {
    if (!quote) {
      setMessage({ kind: "err", text: "Choose a valid future time window." });
      return;
    }
    if (conflict) {
      setMessage({ kind: "err", text: "That bay is already booked for part of this time." });
      return;
    }
    const b = mk.createBooking(space, draft);
    if (b) {
      setMessage({
        kind: "ok",
        text: `Reserved! Booking ${b.id} — demo mode, no payment taken.`,
      });
    } else {
      setMessage({ kind: "err", text: "Could not create booking." });
    }
  }

  return (
    <div className="rounded-2xl border border-ink/10 bg-card p-6 shadow-xl">
      <p className="text-xs font-bold tracking-wide text-brand uppercase">Selected space</p>
      <h3 className="mt-1 text-xl font-extrabold">{space.title}</h3>
      <p className="text-sm text-ink/60">
        {space.type} parking · {space.vehicle.join(", ")} · {space.address}
      </p>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-xs font-bold text-ink/60">
          Date
          <input
            type="date"
            value={date}
            min={tomorrow()}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-ink/15 bg-bg px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="text-xs font-bold text-ink/60">
          From
          <input
            type="time"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 w-full rounded-lg border border-ink/15 bg-bg px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="text-xs font-bold text-ink/60">
          To
          <input
            type="time"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 w-full rounded-lg border border-ink/15 bg-bg px-3 py-2 text-sm text-ink"
          />
        </label>
      </div>

      <div className="mt-4 rounded-xl bg-bg p-4 text-sm">
        {quote ? (
          <dl className="space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-ink/60">{quote.hours}h × ₹{space.pricePerHour}</dt>
              <dd className="font-semibold">₹{quote.subtotal}</dd>
            </div>
            <div className="flex justify-between text-ink/60">
              <dt>SpareBay commission (10%)</dt>
              <dd>₹{quote.commission}</dd>
            </div>
            <div className="flex justify-between border-t border-ink/10 pt-1.5 font-extrabold">
              <dt>You pay</dt>
              <dd className="text-brand">₹{quote.subtotal}</dd>
            </div>
            <div className="flex justify-between text-xs text-ink/50">
              <dt>Owner receives</dt>
              <dd>₹{quote.ownerPayout}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-ink/60">
            Pick a time window — end must be after start, on a future date.
          </p>
        )}
      </div>

      <button
        onClick={reserve}
        disabled={!quote || conflict}
        className="mt-4 w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card shadow-lg transition-all hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Reserve this space
      </button>
      {conflict && (
        <p className="mt-2 text-center text-xs font-semibold text-red-500">
          Time slot conflicts with an existing booking.
        </p>
      )}
      {message && (
        <p
          role="status"
          className={`mt-3 rounded-lg px-3 py-2 text-sm font-semibold ${
            message.kind === "ok" ? "bg-free/15 text-free" : "bg-red-500/10 text-red-500"
          }`}
        >
          {message.text}
        </p>
      )}

      {myBookings.length > 0 && (
        <div className="mt-5 border-t border-ink/10 pt-4">
          <p className="text-xs font-bold tracking-wide text-ink/50 uppercase">
            Your bookings here
          </p>
          <ul className="mt-2 space-y-2">
            {myBookings.map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between rounded-lg bg-bg px-3 py-2 text-sm"
              >
                <span>
                  {b.date} · {b.startTime}–{b.endTime} · ₹{b.subtotal}
                </span>
                <button
                  onClick={() => mk.cancelBooking(b.id)}
                  className="text-xs font-bold text-brand hover:underline"
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Marketplace({ mk }: { mk: Marketplace }) {
  const [vehicle, setVehicle] = useState<VehicleType | "all">("all");
  const [sort, setSort] = useState<"distance" | "price">("distance");

  const filtered = useMemo(() => {
    let list = mk.spaces.filter(
      (s) => vehicle === "all" || s.vehicle.includes(vehicle)
    );
    list = [...list].sort((a, b) =>
      sort === "distance"
        ? a.distanceKm - b.distanceKm
        : a.pricePerHour - b.pricePerHour
    );
    return list;
  }, [mk.spaces, vehicle, sort]);

  return (
    <section id="market" className="relative px-6 py-24 md:px-[6vw]">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-bg/60 via-bg/85 to-bg" />
      <div className="relative">
        <Reveal>
          <p className="text-sm font-bold tracking-widest text-brand uppercase">
            Live marketplace
          </p>
          <h2 className="mt-2 max-w-2xl text-4xl font-extrabold tracking-tight md:text-5xl">
            Find parking in the city — or tap a glowing bay.
          </h2>
          <p className="mt-3 max-w-xl text-ink/60">
            The miniature city behind this page is the demo inventory. Green bays
            are listed and bookable; grey bays are occupied. Select one to see
            pricing and reserve it.
          </p>
        </Reveal>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {VEHICLE_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setVehicle(f.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                vehicle === f.id
                  ? "bg-brand text-card"
                  : "bg-card text-ink/70 border border-ink/10 hover:border-brand/50"
              }`}
            >
              {f.label}
            </button>
          ))}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as "distance" | "price")}
            className="ml-auto rounded-lg border border-ink/15 bg-card px-3 py-1.5 text-sm font-semibold"
          >
            <option value="distance">Nearest first</option>
            <option value="price">Lowest price</option>
          </select>
        </div>

        <Reveal delay={120} className="mt-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
          <div className="grid gap-4 sm:grid-cols-2">
            {filtered.map((s) => (
              <SpaceCard
                key={s.id}
                space={s}
                selected={mk.selectedSpace?.id === s.id}
                onSelect={() => mk.selectSpace(s.id)}
              />
            ))}
            {filtered.length === 0 && (
              <p className="col-span-2 rounded-2xl border border-dashed border-ink/20 p-8 text-center text-ink/50">
                No spaces match that filter yet.
              </p>
            )}
          </div>
          <div className="lg:sticky lg:top-24 lg:self-start">
            {mk.selectedSpace ? (
              <BookingPanel space={mk.selectedSpace} mk={mk} />
            ) : (
              <div className="rounded-2xl border border-dashed border-ink/20 bg-card/60 p-8 text-center">
                <p className="text-4xl">🅿️</p>
                <p className="mt-3 font-bold">No space selected</p>
                <p className="mt-1 text-sm text-ink/60">
                  Pick a listing on the left, or click a green bay in the 3D
                  city behind you.
                </p>
              </div>
            )}
          </div>
        </div>
        </Reveal>
      </div>
    </section>
  );
}
