"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Marketplace } from "@/lib/useMarketplace";
import type { ParkingSpace, VehicleType } from "@/lib/types";
import { bookingsOverlap, quoteBooking } from "@/lib/booking";
import { bookingsUntilNextDiscount, discountLabel } from "@/lib/rewards";
import { PRICING_CONFIG } from "@/lib/pricing";
import { authClient } from "@/lib/auth-client";
import { usePlatformMode } from "@/lib/client-api";
import { openRazorpayCheckout } from "@/lib/razorpay-client";
import { mapApiBooking, type DisplayBooking } from "@/lib/client-api";
import type { LoyaltyConfig } from "@/lib/rewardsConfig";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";
import { bayPosition, BAY_COUNT } from "./city/ParkingLot";
import { OCCUPIED_BAY_INDICES } from "@/lib/data";

const VEHICLE_FILTERS: { id: VehicleType | "all"; label: string }[] = [
  { id: "all", label: "All vehicles" },
  { id: "car", label: "Car" },
  { id: "two-wheeler", label: "Two-wheeler" },
  { id: "ev", label: "EV" },
  { id: "accessible", label: "Accessible" },
];

const PRICE_FILTERS = [
  { id: "any", label: "Any price", max: Infinity },
  { id: "30", label: "≤ ₹30/hr", max: 30 },
  { id: "50", label: "≤ ₹50/hr", max: 50 },
  { id: "100", label: "≤ ₹100/hr", max: 100 },
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function tomorrow() {
  const d = new Date(Date.now() + 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-star" aria-label={`${rating} out of 5`}>
      {"★".repeat(Math.round(rating))}
      <span className="text-ink/30">{"★".repeat(5 - Math.round(rating))}</span>
    </span>
  );
}

/* ---------------- Space card ---------------- */

function SpaceCard({
  space,
  selected,
  onSelect,
  onDetails,
}: {
  space: ParkingSpace;
  selected: boolean;
  onSelect: () => void;
  onDetails: () => void;
}) {
  return (
    <div
      className={`group overflow-hidden rounded-2xl border bg-card transition-all ${
        selected
          ? "border-brand shadow-lift ring-2 ring-brand/30"
          : "border-line shadow-card hover:-translate-y-1 hover:shadow-lift"
      } ${!space.available ? "opacity-60" : ""}`}
    >
      <button onClick={onDetails} className="block w-full text-left">
        <div className="relative aspect-[16/9] overflow-hidden bg-ink/10">
          {space.photos?.[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={space.photos[0]}
              alt={space.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-4xl">🅿️</div>
          )}
          <span className="absolute top-3 left-3 rounded-full bg-night/80 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
            {space.type}
          </span>
          {space.bayIndex !== undefined && (
            <span className="absolute right-3 bottom-3 rounded-full bg-free px-2.5 py-1 text-[11px] font-bold text-white">
              Bay {String(space.bayIndex + 1).padStart(2, "0")}
            </span>
          )}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-extrabold">{space.title}</h3>
              <p className="mt-0.5 text-xs font-semibold text-ink/70">
                {space.area}, {space.city} · {space.distanceKm} km
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-lg font-extrabold text-brand">₹{space.pricePerHour}</p>
              <p className="text-[11px] text-ink/70">per hour</p>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs">
            <Stars rating={space.rating} />
            <span className="font-semibold text-ink/60">
              {space.rating} · {space.reviewCount} reviews
            </span>
          </div>
        </div>
      </button>
      <div className="flex gap-2 border-t border-line px-4 py-3">
        <button
          onClick={onDetails}
          className="flex-1 rounded-lg border border-line px-3 py-2 text-sm font-bold text-ink/70 transition-colors hover:border-brand/50 hover:text-brand"
        >
          Details
        </button>
        <button
          onClick={onSelect}
          disabled={!space.available}
          className={`flex-1 rounded-lg px-3 py-2 text-sm font-extrabold transition-all ${
            selected
              ? "bg-ink text-card"
              : "bg-brand text-card hover:brightness-110"
          } disabled:cursor-not-allowed disabled:opacity-40`}
        >
          {selected ? "Selected ✓" : space.available ? "Select" : "Unavailable"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- Bay minimap ---------------- */

function BayMinimap({
  spaces,
  selectedSpaceId,
  onSelect,
}: {
  spaces: ParkingSpace[];
  selectedSpaceId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const byBay = useMemo(() => {
    const map = new Map<number, ParkingSpace>();
    spaces.forEach((s) => {
      if (s.bayIndex !== undefined) map.set(s.bayIndex, s);
    });
    return map;
  }, [spaces]);

  // normalise bay world coords into the svg viewbox
  const W = 220;
  const H = 120;
  const xs = Array.from({ length: BAY_COUNT }, (_, i) => bayPosition(i)[0]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const px = (x: number) => 14 + ((x - minX) / (maxX - minX)) * (W - 28);
  const pz = (_z: number, row: number) => 22 + row * 76;

  return (
    <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
      <p className="text-xs font-extrabold tracking-widest text-ink/70 uppercase">
        Demo city map
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full">
        {/* lot pad */}
        <rect x="8" y="14" width={W - 16} height={H - 22} rx="10" fill="#49516a" opacity="0.15" />
        {/* aisle */}
        <line x1="10" y1={H / 2} x2={W - 10} y2={H / 2} stroke="#8a94a3" strokeWidth="3" strokeDasharray="6 5" />
        {Array.from({ length: BAY_COUNT }, (_, i) => {
          const [bx] = bayPosition(i);
          const row = Math.floor(i / 8);
          const space = byBay.get(i);
          const occupied = OCCUPIED_BAY_INDICES.has(i);
          const listed = !!space?.available;
          const fill = occupied
            ? "#8a94a3"
            : space?.vehicle.includes("accessible")
              ? "#3b82f6"
              : space?.vehicle.includes("ev")
                ? "#16a34a"
                : listed
                  ? "#22c57e"
                  : "#54657f";
          const selected = space?.id === selectedSpaceId;
          return (
            <g key={i}>
              <rect
                x={px(bx) - 11}
                y={pz(0, row) - 7}
                width="22"
                height="14"
                rx="3"
                fill={fill}
                stroke={selected ? "#f2b705" : "transparent"}
                strokeWidth="2.5"
                className={listed ? "cursor-pointer" : ""}
                onClick={() => listed && onSelect(selected ? null : space!.id)}
              >
                {listed && (
                  <title>{space!.title}</title>
                )}
              </rect>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-ink/60">
        <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-[#22c57e]" /> Available</span>
        <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-[#3b82f6]" /> Accessible</span>
        <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-[#16a34a]" /> EV</span>
        <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-[#8a94a3]" /> Occupied</span>
      </div>
    </div>
  );
}

/* ---------------- Listing detail modal ---------------- */

function ListingModal({
  space,
  mk,
  onClose,
}: {
  space: ParkingSpace;
  mk: Marketplace;
  onClose: () => void;
}) {
  const [photo, setPhoto] = useState(0);
  const photos = space.photos ?? [];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[90] flex items-end justify-center bg-night/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 60, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 40, opacity: 0, scale: 0.98 }}
        transition={{ type: "spring", damping: 28, stiffness: 320 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-card shadow-pop sm:rounded-3xl"
      >
        {/* gallery */}
        <div className="relative aspect-[16/9] bg-ink/10">
          {photos[photo] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photos[photo]} alt={space.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-6xl">🅿️</div>
          )}
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-night/70 text-white backdrop-blur transition-colors hover:bg-night"
          >
            ✕
          </button>
          {photos.length > 1 && (
            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
              {photos.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPhoto(i)}
                  aria-label={`Photo ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${i === photo ? "w-6 bg-white" : "w-2 bg-white/50"}`}
                />
              ))}
            </div>
          )}
        </div>

        <div className="p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold tracking-widest text-brand uppercase">
                {space.type} · {space.area}
              </p>
              <h3 className="mt-1 text-2xl font-extrabold">{space.title}</h3>
              <p className="mt-1 text-sm text-ink/60">
                {space.address}, {space.city} · {space.distanceKm} km away
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-extrabold text-brand">₹{space.pricePerHour}</p>
              <p className="text-xs text-ink/70">per hour{space.pricePerDay ? ` · ₹${space.pricePerDay}/day` : ""}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1.5">
              <Stars rating={space.rating} /> {space.rating} ({space.reviewCount})
            </span>
            <span className="rounded-full bg-ink/10 px-3 py-1.5">{space.spotSize ?? "standard"} spot</span>
            {space.vehicle.map((v) => (
              <span key={v} className="rounded-full bg-ink/10 px-3 py-1.5 capitalize">{v.replace("-", " ")}</span>
            ))}
            {space.availableDays && (
              <span className="rounded-full bg-ink/10 px-3 py-1.5">
                {space.availableDays.map((d) => DAY_NAMES[d]).join(" · ")}
              </span>
            )}
            {(space.openTime || space.closeTime) && (
              <span className="rounded-full bg-ink/10 px-3 py-1.5">
                {space.openTime ?? "24h"}–{space.closeTime ?? "24h"}
              </span>
            )}
          </div>

          <p className="mt-5 text-ink/70">{space.description}</p>

          {space.amenities.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {space.amenities.map((a) => (
                <span key={a} className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink/60">
                  ✓ {a}
                </span>
              ))}
            </div>
          )}

          {/* owner */}
          {space.owner && (
            <div className="mt-6 flex items-center gap-4 rounded-2xl border border-line bg-bg/60 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand font-extrabold text-white">
                {space.owner.name[0]}
              </div>
              <div className="flex-1">
                <p className="font-extrabold">
                  {space.owner.name}
                  {space.owner.verified && <span className="ml-2 text-xs font-bold text-free">✓ Verified owner</span>}
                </p>
                <p className="text-xs text-ink/70">
                  Host since {space.owner.since} · {space.owner.trips} trips · replies {space.owner.responseTime}
                </p>
              </div>
              <div className="text-right">
                <Stars rating={space.owner.rating} />
                <p className="text-xs font-bold">{space.owner.rating}</p>
              </div>
            </div>
          )}

          {/* reviews — live DB listings fetch real reviews + submission form */}
          {UUID_RE.test(space.id) ? (
            <LiveReviews spaceId={space.id} />
          ) : (
            space.reviews && space.reviews.length > 0 && (
              <div className="mt-6">
                <h4 className="font-extrabold">Recent reviews</h4>
                <div className="mt-3 space-y-3">
                  {space.reviews.map((r) => (
                    <div key={r.id} className="rounded-xl border border-line p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold">{r.author}</p>
                        <Stars rating={r.rating} />
                      </div>
                      <p className="mt-1 text-sm text-ink/60">{r.text}</p>
                      <p className="mt-1 text-[11px] text-ink/60">{r.date}</p>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}

          {/* booking */}
          <div className="mt-6 border-t border-line pt-6">
            <BookingPanel space={space} mk={mk} compact />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface LiveReview {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
}

/** Live reviews + submission form for DB-backed listings. */
function LiveReviews({ spaceId }: { spaceId: string }) {
  const platform = usePlatformMode();
  const { data: session } = authClient.useSession();
  const [reviews, setReviews] = useState<LiveReview[] | null>(null);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  const load = () =>
    fetch(`/api/listings/${spaceId}`)
      .then((r) => r.json())
      .then((d) => setReviews(d.reviews ?? []))
      .catch(() => setReviews([]));

  useEffect(() => {
    if (platform.dbEnabled) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform.dbEnabled, spaceId]);

  async function submit() {
    setState("sending");
    setError("");
    const r = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spaceId, rating, text }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      setState("done");
      setText("");
      void load();
    } else {
      setState("error");
      setError(d.error ?? "Could not submit review");
    }
  }

  return (
    <div className="mt-6">
      <h4 className="font-extrabold">Reviews</h4>
      {reviews === null ? (
        <p className="mt-3 text-sm text-ink/60">Loading reviews…</p>
      ) : reviews.length === 0 ? (
        <p className="mt-3 text-sm text-ink/60">No reviews yet — be the first after a completed booking.</p>
      ) : (
        <div className="mt-3 space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-xl border border-line p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">{r.author}</p>
                <Stars rating={r.rating} />
              </div>
              <p className="mt-1 text-sm text-ink/60">{r.text}</p>
              <p className="mt-1 text-[11px] text-ink/60">{r.date}</p>
            </div>
          ))}
        </div>
      )}

      {platform.dbEnabled && session?.user && state !== "done" && (
        <div className="mt-4 rounded-xl border border-line p-4">
          <p className="text-sm font-bold">Write a review</p>
          <p className="mt-0.5 text-[11px] text-ink/60">Only customers with a completed booking at this space can review.</p>
          <div className="mt-3 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setRating(n)} aria-label={`${n} stars`} className={`text-2xl transition ${n <= rating ? "text-star" : "text-ink/25"}`}>
                ★
              </button>
            ))}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="How was the space?"
            className="mt-3 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
          />
          {state === "error" && <p className="mt-2 text-xs font-bold text-red-500">{error}</p>}
          <button
            onClick={submit}
            disabled={state === "sending" || text.trim().length < 4}
            className="mt-3 rounded-lg bg-brand px-4 py-2 text-xs font-extrabold text-card transition hover:brightness-110 disabled:opacity-50"
          >
            {state === "sending" ? "Submitting…" : "Submit review"}
          </button>
        </div>
      )}
      {state === "done" && <p className="mt-3 text-xs font-bold text-free">Review submitted — thanks!</p>}
    </div>
  );
}

/* ---------------- Booking panel + confirmation ---------------- */

function BookingPanel({ space, mk, compact = false }: { space: ParkingSpace; mk: Marketplace; compact?: boolean }) {
  const [date, setDate] = useState(tomorrow());
  const [from, setFrom] = useState("10:00");
  const [to, setTo] = useState("12:00");
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [confirmed, setConfirmed] = useState<DisplayBooking | null>(null);
  const [booking, setBooking] = useState(false);
  const [sandboxMode, setSandboxMode] = useState(false);

  const { data: session } = authClient.useSession();
  const platform = usePlatformMode();
  const liveMode = platform.dbEnabled && !!session?.user;

  // Server-side bookings + rewards rate when live
  const [liveBookings, setLiveBookings] = useState<DisplayBooking[]>([]);
  const [liveRate, setLiveRate] = useState(0);
  const [liveCompleted, setLiveCompleted] = useState(0);

  const refreshLive = async () => {
    const [bRes, rRes] = await Promise.all([
      fetch("/api/bookings").then((r) => r.json()).catch(() => ({ bookings: [] })),
      fetch("/api/rewards").then((r) => r.json()).catch(() => null),
    ]);
    setLiveBookings(((bRes.bookings ?? []) as Record<string, unknown>[]).map(mapApiBooking));
    if (rRes?.nextDiscountRate !== undefined) setLiveRate(Number(rRes.nextDiscountRate));
    if (rRes?.completedBookings !== undefined) setLiveCompleted(Number(rRes.completedBookings));
  };

  useEffect(() => {
    const id = setTimeout(() => {
      if (liveMode) void refreshLive();
    }, 0);
    return () => clearTimeout(id);
     
  }, [liveMode, space.id]);

  const completedCount = liveMode ? liveCompleted : mk.completedCount;
  const nextRate = liveMode ? liveRate : mk.nextDiscountRate;
  const loyaltyCfg: LoyaltyConfig =
    liveMode && platform.config
      ? {
          enabled: platform.config.loyaltyEnabled ?? true,
          cycleLength: platform.config.cycleLength ?? 10,
          discountByCyclePosition: Object.fromEntries(
            Object.entries(platform.config.discountSchedule ?? {}).map(([k, v]) => [Number(k), v])
          ),
          milestones: [],
          vouchersEnabled: platform.config.vouchersEnabled ?? true,
        }
      : mk.loyaltyConfig;

  async function serverReserve() {
    setBooking(true);
    setMessage(null);
    const start = new Date(`${date}T${from}:00`);
    const end = new Date(`${date}T${to}:00`);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spaceId: space.id, start: start.toISOString(), end: end.toISOString() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "err", text: data.error ?? "Booking failed — please try again." });
        return;
      }

      if (data.payment) {
        // Real Razorpay checkout
        const result = await openRazorpayCheckout({
          keyId: data.payment.keyId,
          orderId: data.payment.orderId,
          amountPaise: data.payment.amount,
          description: `${space.title} · parking`,
          email: session?.user?.email,
        });
        if (!result.paid) {
          setMessage({ kind: "err", text: "Payment cancelled — the booking expires if left unpaid." });
          void refreshLive();
          return;
        }
        const v = await fetch("/api/payments/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: data.booking.id,
            orderId: result.orderId,
            paymentId: result.paymentId,
            signature: result.signature,
          }),
        });
        const vd = await v.json();
        if (!v.ok) {
          setMessage({ kind: "err", text: vd.error ?? "Payment verification failed." });
          void refreshLive();
          return;
        }
        setConfirmed(mapApiBooking(vd.booking ?? data.booking));
        setSandboxMode(false);
      } else {
        // Sandbox mode — no payment gateway configured
        setConfirmed(mapApiBooking(data.booking));
        setSandboxMode(true);
        setMessage({ kind: "ok", text: "Sandbox checkout — booking confirmed without a real payment." });
      }
      void refreshLive();
    } catch {
      setMessage({ kind: "err", text: "Network error — please try again." });
    } finally {
      setBooking(false);
    }
  }

  async function apiCancel(id: string) {
    await fetch(`/api/bookings/${id}/cancel`, { method: "POST" });
    void refreshLive();
  }

  async function apiComplete(id: string) {
    await fetch(`/api/bookings/${id}/complete`, { method: "POST" });
    void refreshLive();
  }

  const draft = useMemo(
    () => ({ spaceId: space.id, date, startTime: from, endTime: to }),
    [space.id, date, from, to]
  );

  const quote = useMemo(
    () => quoteBooking(space, draft, nextRate),
    [space, draft, nextRate]
  );
  const conflict = useMemo(
    () =>
      mk.bookings.some(
        (b) =>
          b.spaceId === space.id &&
          b.status !== "cancelled" &&
          bookingsOverlap(b, draft)
      ) ||
      (liveMode &&
        liveBookings.some(
          (b) =>
            b.spaceId === space.id &&
            b.status !== "cancelled" &&
            bookingsOverlap(b, draft)
        )),
    [mk.bookings, liveBookings, liveMode, space.id, draft]
  );

  // availability window check (demo)
  const outsideHours = useMemo(() => {
    if (!space.openTime || !space.closeTime) return false;
    return from < space.openTime || to > space.closeTime;
  }, [space.openTime, space.closeTime, from, to]);

  const shownBookings: DisplayBooking[] = liveMode
    ? liveBookings.filter((b) => b.spaceId === space.id)
    : mk.bookingsForSpace(space.id);

  async function reserve() {
    if (!quote) {
      setMessage({ kind: "err", text: "Choose a valid future time window." });
      return;
    }
    if (conflict) {
      setMessage({ kind: "err", text: "That bay is already booked for part of this time." });
      return;
    }
    if (outsideHours) {
      setMessage({ kind: "err", text: `This space is only available ${space.openTime}–${space.closeTime}.` });
      return;
    }
    if (liveMode) {
      await serverReserve();
      return;
    }
    setBooking(true);
    setMessage(null);
    // simulate network latency for the demo
    await new Promise((r) => setTimeout(r, 700));
    const b = mk.createBooking(space, draft);
    setBooking(false);
    if (b) {
      setConfirmed(b);
    } else {
      setMessage({ kind: "err", text: "Could not create booking — slot may have just been taken." });
    }
  }

  const input =
    "mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";

  return (
    <div className={compact ? "" : "rounded-2xl border border-line bg-card p-6 shadow-lift"}>
      {!compact && (
        <>
          <p className="text-xs font-extrabold tracking-widest text-brand uppercase">Selected space</p>
          <h3 className="mt-1 text-xl font-extrabold">{space.title}</h3>
          <p className="text-sm text-ink/60">
            {space.type} parking · {space.vehicle.join(", ")} · {space.address}
          </p>
        </>
      )}

      <div className={`grid grid-cols-1 gap-3 ${compact ? "" : "mt-5 sm:grid-cols-3"}`}>
        <label className="text-xs font-bold text-ink/60">
          Date
          <input type="date" value={date} min={tomorrow()} onChange={(e) => setDate(e.target.value)} className={input} />
        </label>
        <label className="text-xs font-bold text-ink/60">
          From
          <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} className={input} />
        </label>
        <label className="text-xs font-bold text-ink/60">
          To
          <input type="time" value={to} onChange={(e) => setTo(e.target.value)} className={input} />
        </label>
      </div>

      {/* loyalty banner */}
      {loyaltyCfg.enabled && (
        <div
          className={`mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            quote && quote.loyaltyDiscount > 0
              ? "border-accent/60 bg-accent/10 text-ink"
              : "border-line bg-bg/70 text-ink/70"
          }`}
        >
          <span className="text-base leading-none">🎁</span>
          <span>
            {quote && quote.loyaltyDiscount > 0 ? (
              <>
                You&apos;re on booking #{completedCount + 1} — enjoy{" "}
                <strong>{discountLabel(nextRate)} off</strong> thanks to SpareBay
                loyalty. The final payment is shared 80% to the owner and
                20% to SpareBay.
              </>
            ) : nextRate > 0 ? null : (
              <>
                {completedCount} completed booking{completedCount === 1 ? "" : "s"} — complete{" "}
                <strong>{bookingsUntilNextDiscount(completedCount, loyaltyCfg)}</strong> more
                to unlock your next loyalty discount.
              </>
            )}
          </span>
        </div>
      )}

      <div className="mt-4 rounded-xl bg-bg p-4 text-sm">
        {quote ? (
          <dl className="space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-ink/60">
                Parking ({quote.hours}h × owner rate ₹{space.pricePerHour})
              </dt>
              <dd className="font-semibold">₹{quote.ownerCharge}</dd>
            </div>
            <div className="flex justify-between text-ink/60">
              <dt>SpareBay platform markup ({Math.round(PRICING_CONFIG.markupRate * 100)}%)</dt>
              <dd>₹{quote.markup}</dd>
            </div>
            {quote.loyaltyDiscount > 0 && (
              <div className="flex justify-between font-semibold text-free">
                <dt>Loyalty discount ({Math.round(quote.discountRate * 100)}%)</dt>
                <dd>−₹{quote.loyaltyDiscount}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-1.5 font-extrabold">
              <dt>You pay</dt>
              <dd className="text-brand">₹{quote.customerPays}</dd>
            </div>
            <div className="flex justify-between text-xs text-ink/70">
              <dt>Owner allocation (80%)</dt>
              <dd>₹{quote.ownerPayout}</dd>
            </div>
            <div className="flex justify-between text-[11px] text-ink/60">
              <dt>SpareBay allocation (20%)</dt>
              <dd>₹{quote.platformRevenue}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-ink/60">Pick a time window — end must be after start, on a future date.</p>
        )}
      </div>

      <button
        onClick={reserve}
        disabled={!quote || conflict || booking}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card shadow-lg transition-all hover:scale-[1.01] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {booking ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            Reserving…
          </>
        ) : (
          "Reserve this space"
        )}
      </button>
      {conflict && (
        <p className="mt-2 text-center text-xs font-semibold text-red-600">
          Time slot conflicts with an existing booking.
        </p>
      )}
      {outsideHours && !conflict && (
        <p className="mt-2 text-center text-xs font-semibold text-amber-700">
          Outside this space&apos;s listed hours.
        </p>
      )}
      {message && (
        <p
          role="status"
          className={`mt-3 rounded-lg px-3 py-2 text-sm font-semibold ${
            message.kind === "ok" ? "bg-free/15 text-free" : "bg-red-500/10 text-red-600"
          }`}
        >
          {message.text}
        </p>
      )}

      {shownBookings.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-xs font-extrabold tracking-widest text-ink/70 uppercase">Your bookings here</p>
          <ul className="mt-2 space-y-2">
            {shownBookings.map((b) => (
              <li key={b.id} className="flex items-center justify-between rounded-lg bg-bg px-3 py-2 text-sm">
                <span>
                  {b.date} · {b.startTime}–{b.endTime} · ₹{b.subtotal}
                  {b.status === "pending" && (
                    <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-700 uppercase">
                      Awaiting payment
                    </span>
                  )}
                  {b.status === "completed" && (
                    <span className="ml-2 rounded-full bg-free/15 px-2 py-0.5 text-[10px] font-extrabold text-free uppercase">
                      Completed
                    </span>
                  )}
                </span>
                <span className="flex gap-2">
                  {liveMode ? (
                    <>
                      {b.status === "confirmed" && b.apiOwnerId === session?.user?.id && (
                        <button onClick={() => apiComplete(b.id)} className="text-xs font-bold text-free hover:underline" title="Mark parking session complete — counts toward loyalty">
                          Complete
                        </button>
                      )}
                      {(b.status === "pending" || b.status === "confirmed") && (
                        <button onClick={() => apiCancel(b.id)} className="text-xs font-bold text-brand hover:underline">
                          Cancel
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      {b.status === "confirmed" && (
                        <button
                          onClick={() => mk.updateBookingStatus(b.id, "completed")}
                          className="text-xs font-bold text-free hover:underline"
                          title="Demo: mark parking session complete — counts toward loyalty"
                        >
                          Complete
                        </button>
                      )}
                      {b.status !== "cancelled" && b.status !== "completed" && (
                        <button onClick={() => mk.cancelBooking(b.id)} className="text-xs font-bold text-brand hover:underline">
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* confirmation overlay */}
      <AnimatePresence>
        {confirmed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex items-center justify-center bg-night/60 p-6 backdrop-blur-sm"
            onClick={() => setConfirmed(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: "spring", damping: 24, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-card p-8 text-center shadow-pop"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.15, type: "spring", damping: 12 }}
                className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-free text-3xl text-white"
              >
                ✓
              </motion.div>
              <h3 className="mt-4 text-2xl font-extrabold">You&apos;re parked in.</h3>
              <p className="mt-2 text-sm text-ink/60">
                {sandboxMode
                  ? "Sandbox checkout — booking confirmed without a real payment. Show this reference at the space."
                  : liveMode
                    ? "Payment verified — your reservation is confirmed. Show this reference at the space."
                    : "Demo reservation confirmed — no payment was taken and nothing was charged. Show this reference at the space."}
              </p>
              {sandboxMode && (
                <p className="mt-2 rounded-lg bg-amber-500/15 px-3 py-1.5 text-[11px] font-extrabold tracking-wide text-amber-700 uppercase">
                  Sandbox mode — Razorpay keys not configured
                </p>
              )}
              <div className="mt-5 rounded-xl bg-bg p-4 text-left text-sm">
                <div className="flex justify-between py-1"><span className="text-ink/70">Space</span><span className="font-bold">{space.title}</span></div>
                <div className="flex justify-between py-1"><span className="text-ink/70">When</span><span className="font-bold">{confirmed.date} · {confirmed.startTime}–{confirmed.endTime}</span></div>
                <div className="flex justify-between py-1"><span className="text-ink/70">Parking charge</span><span className="font-bold">₹{confirmed.ownerCharge}</span></div>
                <div className="flex justify-between py-1"><span className="text-ink/70">Platform markup</span><span className="font-bold">₹{confirmed.markup}</span></div>
                {confirmed.loyaltyDiscount > 0 && (
                  <div className="flex justify-between py-1"><span className="font-bold text-free">Loyalty discount</span><span className="font-bold text-free">−₹{confirmed.loyaltyDiscount}</span></div>
                )}
                <div className="flex justify-between py-1"><span className="text-ink/70">Total paid</span><span className="font-bold text-brand">₹{confirmed.subtotal}</span></div>
                <div className="flex justify-between py-1"><span className="text-ink/70">Reference</span><span className="font-mono text-xs font-bold">{confirmed.id.toUpperCase()}</span></div>
              </div>
              <button
                onClick={() => setConfirmed(null)}
                className="mt-6 w-full rounded-xl bg-brand px-5 py-3 font-extrabold text-card transition-colors hover:brightness-110"
              >
                Done
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Marketplace section ---------------- */

export function Marketplace({ mk }: { mk: Marketplace }) {
  const [vehicle, setVehicle] = useState<VehicleType | "all">("all");
  const [price, setPrice] = useState("any");
  const [sort, setSort] = useState<"distance" | "price" | "rating">("distance");
  const [query, setQuery] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);

  // Live mode: listings come from Neon when the DB is configured.
  const platform = usePlatformMode();
  const [dbSpaces, setDbSpaces] = useState<ParkingSpace[] | null>(null);
  useEffect(() => {
    if (!platform.dbEnabled) return;
    fetch("/api/listings")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.spaces)) setDbSpaces(d.spaces as ParkingSpace[]);
      })
      .catch(() => {});
  }, [platform.dbEnabled]);

  const spaces = dbSpaces ?? mk.spaces;
  const selectedSpace =
    mk.selectedSpace ?? spaces.find((s) => s.id === mk.selectedSpaceId) ?? null;

  const filtered = useMemo(() => {
    const max = PRICE_FILTERS.find((p) => p.id === price)?.max ?? Infinity;
    const q = query.trim().toLowerCase();
    let list = spaces.filter((s) => {
      if (vehicle !== "all" && !s.vehicle.includes(vehicle)) return false;
      if (s.pricePerHour > max) return false;
      if (
        q &&
        ![s.title, s.area, s.address, s.city].join(" ").toLowerCase().includes(q)
      )
        return false;
      return true;
    });
    list = [...list].sort((a, b) =>
      sort === "distance"
        ? a.distanceKm - b.distanceKm
        : sort === "price"
          ? a.pricePerHour - b.pricePerHour
          : b.rating - a.rating
    );
    return list;
  }, [spaces, vehicle, price, sort, query]);

  const detailSpace = detailId ? spaces.find((s) => s.id === detailId) ?? null : null;

  return (
    <section id="market" className="relative px-5 py-24 md:px-[6vw]">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-bg/80 via-bg/95 to-bg" />
      <div className="relative">
        <SectionHeading
          eyebrow="Live marketplace"
          title="Find parking in the city — or tap a glowing bay."
          subtitle="The miniature city behind this page is the demo inventory. Green bays are listed and bookable; blue bays are accessible, darker green are EV. Select one to see pricing and reserve it."
        />

        {/* search + filters */}
        <Reveal delay={100} className="mt-8">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink/60">🔍</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search area, address or space name…"
                className="w-full rounded-xl border border-line bg-card py-3 pr-4 pl-11 text-sm shadow-card focus:border-brand focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {PRICE_FILTERS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPrice(p.id)}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                    price === p.id
                      ? "bg-ink text-card"
                      : "border border-line bg-card text-ink/60 hover:border-brand/50"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-semibold shadow-card"
              >
                <option value="distance">Nearest first</option>
                <option value="price">Lowest price</option>
                <option value="rating">Top rated</option>
              </select>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {VEHICLE_FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setVehicle(f.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                  vehicle === f.id
                    ? "bg-brand text-card"
                    : "border border-line bg-card text-ink/60 hover:border-brand/50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </Reveal>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div>
            <Reveal delay={140}>
              <p className="mb-4 text-sm font-semibold text-ink/70">
                {filtered.length} space{filtered.length === 1 ? "" : "s"} found
                {query && ` for “${query}”`}
              </p>
              <div className="grid gap-5 sm:grid-cols-2">
                {filtered.map((s) => (
                  <SpaceCard
                    key={s.id}
                    space={s}
                    selected={selectedSpace?.id === s.id}
                    onSelect={() => mk.selectSpace(s.id)}
                    onDetails={() => setDetailId(s.id)}
                  />
                ))}
              </div>
              {filtered.length === 0 && (
                <div className="rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
                  <p className="text-3xl">🔍</p>
                  <p className="mt-2 font-bold">No spaces match those filters</p>
                  <p className="mt-1 text-sm text-ink/70">Try a different area or raise the price cap.</p>
                  <button
                    onClick={() => { setQuery(""); setVehicle("all"); setPrice("any"); }}
                    className="mt-4 rounded-lg bg-brand px-4 py-2 text-sm font-bold text-card"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </Reveal>
          </div>

          <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <Reveal delay={180}>
              <BayMinimap
                spaces={spaces}
                selectedSpaceId={selectedSpace?.id ?? null}
                onSelect={(id) => {
                  mk.selectSpace(id);
                  if (id) setDetailId(null);
                }}
              />
            </Reveal>
            {selectedSpace ? (
              <Reveal delay={220}>
                <BookingPanel space={selectedSpace} mk={mk} />
              </Reveal>
            ) : (
              <Reveal delay={220}>
                <div className="rounded-2xl border border-dashed border-line bg-card/70 p-8 text-center">
                  <p className="text-4xl">🅿️</p>
                  <p className="mt-3 font-bold">No space selected</p>
                  <p className="mt-1 text-sm text-ink/60">
                    Pick a listing, tap a bay on the map, or click a green bay in
                    the 3D city behind you.
                  </p>
                </div>
              </Reveal>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {detailSpace && (
          <ListingModal space={detailSpace} mk={mk} onClose={() => setDetailId(null)} />
        )}
      </AnimatePresence>
    </section>
  );
}
