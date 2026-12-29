"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePlatformMode } from "@/lib/client-api";
import type { ParkingSpace, SpaceType, SpotSize, VehicleType } from "@/lib/types";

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
const AMENITY_OPTIONS = ["Covered", "Security camera", "EV charging", "Accessible ramp", "24/7 access", "Well-lit"];

const EMPTY = {
  title: "",
  description: "",
  type: "garage" as SpaceType,
  price: "",
  dailyPrice: "",
  address: "",
  area: "",
  city: "Mumbai",
  distanceKm: "2.5",
  vehicles: ["car"] as VehicleType[],
  size: "standard" as SpotSize,
  days: [] as number[],
  openTime: "",
  closeTime: "",
  photos: ["", "", ""] as string[],
  amenities: [] as string[],
};

export function OwnerListingForm({ spaceId }: { spaceId?: string }) {
  const router = useRouter();
  const platform = usePlatformMode();
  const editing = Boolean(spaceId);
  const [form, setForm] = useState(EMPTY);
  const [existing, setExisting] = useState<ParkingSpace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingSpace, setLoadingSpace] = useState(editing);

  // Prefill when editing
  useEffect(() => {
    if (!editing || !spaceId) return;
    fetch(`/api/listings/${spaceId}`)
      .then((r) => r.json())
      .then((d) => {
        const s = d.space as ParkingSpace | undefined;
        if (!s) { setError("Listing not found"); setLoadingSpace(false); return; }
        setExisting(s);
        setForm({
          title: s.title,
          description: s.description ?? "",
          type: s.type,
          price: String(s.pricePerHour),
          dailyPrice: s.pricePerDay === null ? "" : String(s.pricePerDay),
          address: s.address ?? "",
          area: s.area ?? "",
          city: s.city || "Mumbai",
          distanceKm: String(s.distanceKm ?? 2.5),
          vehicles: s.vehicle ?? ["car"],
          size: s.spotSize ?? "standard",
          days: s.availableDays ?? [],
          openTime: s.openTime ?? "",
          closeTime: s.closeTime ?? "",
          photos: [s.photos?.[0] ?? "", s.photos?.[1] ?? "", s.photos?.[2] ?? ""],
          amenities: s.amenities ?? [],
        });
        setLoadingSpace(false);
      })
      .catch(() => { setError("Could not load listing"); setLoadingSpace(false); });
  }, [editing, spaceId]);

  function toggle<T>(arr: T[], v: T, set: (a: T[]) => void) {
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const price = Number(form.price);
    if (!form.title || !price || form.vehicles.length === 0) {
      setError("Title, hourly price and at least one vehicle type are required.");
      return;
    }
    const photos = form.photos.map((p) => p.trim()).filter(Boolean);
    setBusy(true);

    if (editing && spaceId) {
      const body: Record<string, unknown> = {
        title: form.title,
        description: form.description,
        type: form.type,
        vehicleTypes: form.vehicles,
        pricePerHour: price,
        pricePerDay: form.dailyPrice ? Number(form.dailyPrice) : null,
        address: form.address,
        area: form.area,
        city: form.city,
        distanceKm: Number(form.distanceKm) || 0,
        spotSize: form.size,
        amenities: [...new Set([...form.amenities, ...(photos.length ? ["Photos provided"] : [])])],
        photos,
        availableDays: form.days,
        openTime: form.openTime || null,
        closeTime: form.closeTime || null,
      };
      const r = await fetch(`/api/listings/${spaceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setBusy(false);
      if (r.ok) router.push("/owner/listings");
      else {
        const d = await r.json().catch(() => ({}));
        setError(d.error ?? "Could not update listing");
      }
      return;
    }

    const r = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        description: form.description || "Quiet spot, easy access — details shared after booking.",
        type: form.type,
        vehicleTypes: form.vehicles,
        pricePerHour: price,
        pricePerDay: form.dailyPrice ? Number(form.dailyPrice) : null,
        address: form.address || "Address shared after booking",
        area: form.area || "Your neighbourhood",
        city: form.city || "Mumbai",
        distanceKm: Number(form.distanceKm) || 2.5,
        amenities: [...new Set([...form.amenities, ...(photos.length ? ["Photos provided"] : [])])],
        photos,
        spotSize: form.size,
        availableDays: form.days,
        openTime: form.openTime || null,
        closeTime: form.closeTime || null,
      }),
    });
    setBusy(false);
    if (r.ok) router.push("/owner/listings");
    else {
      const d = await r.json().catch(() => ({}));
      setError(d.error === "Insufficient permissions"
        ? "Your account needs the owner role — choose “List My Space” in onboarding or switch to owner mode."
        : (d.error ?? "Could not create listing"));
    }
  }

  const input = "mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-2.5 text-sm text-ink focus:border-brand focus:outline-none";
  const label = "block text-xs font-extrabold tracking-wide text-ink/60 uppercase";

  if (!platform.ready || loadingSpace) {
    return <p className="font-extrabold text-ink/60">{editing ? "Loading listing…" : "Loading…"}</p>;
  }
  if (!platform.dbEnabled) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
        <p className="font-extrabold">Demo mode</p>
        <p className="mt-1 text-sm text-ink/60">Listing creation needs a configured database — sign in once accounts are live.</p>
        <Link href="/login" className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card">Sign in</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl rounded-3xl border border-line bg-card p-7 shadow-lift md:p-8">
      <Link href="/owner/listings" className="text-xs font-bold text-ink/60 hover:text-ink">← My listings</Link>
      <h2 className="mt-2 text-2xl font-extrabold">{editing ? "Edit listing" : "Add a parking space"}</h2>
      <p className="mb-6 text-xs text-ink/60">
        {editing
          ? `Editing “${existing?.title ?? "listing"}”`
          : "This listing publishes straight to the live marketplace once saved."}
      </p>
      {error && <p className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600">{error}</p>}

      <label className={label}>Title<input required maxLength={48} placeholder="e.g. Basement bay, Tower B" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={input} /></label>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className={label}>Type
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as SpaceType })} className={input}>
            {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className={label}>Spot size
          <select value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value as SpotSize })} className={input}>
            {SIZES.map((s) => <option key={s.id} value={s.id}>{s.label} — {s.hint}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className={label}>₹ / hour<input required type="number" min={1} placeholder="40" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={input} /></label>
        <label className={label}>₹ / day <span className="normal-case opacity-60">(optional)</span><input type="number" min={1} placeholder="300" value={form.dailyPrice} onChange={(e) => setForm({ ...form, dailyPrice: e.target.value })} className={input} /></label>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className={label}>Opens at<input type="time" value={form.openTime} onChange={(e) => setForm({ ...form, openTime: e.target.value })} className={input} /></label>
        <label className={label}>Closes at<input type="time" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} className={input} /></label>
      </div>

      <label className={`${label} mt-4`}>Address<input placeholder="Street, building, landmark" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={input} /></label>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className={label}>Area<input placeholder="e.g. Bandra West" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className={input} /></label>
        <label className={label}>City<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={input} /></label>
      </div>
      <label className={`${label} mt-4`}>Distance from centre (km)<input type="number" min={0} step="0.1" value={form.distanceKm} onChange={(e) => setForm({ ...form, distanceKm: e.target.value })} className={input} /></label>

      <label className={`${label} mt-4`}>Description<textarea rows={3} maxLength={1000} placeholder="Access notes, clearance height, what drivers should know…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={input} /></label>

      <div className={label}>
        Accepts
        <div className="mt-2 flex flex-wrap gap-2">
          {VEHICLES.map((v) => (
            <button type="button" key={v} onClick={() => toggle(form.vehicles, v, (a) => setForm({ ...form, vehicles: a }))}
              className={`rounded-full px-3.5 py-2 text-xs font-bold capitalize transition-colors ${form.vehicles.includes(v) ? "bg-brand text-card" : "border border-line bg-bg text-ink/60 hover:border-brand/50"}`}>
              {v.replace("-", " ")}
            </button>
          ))}
        </div>
      </div>

      <div className={label}>
        Available days
        <div className="mt-2 flex flex-wrap gap-2">
          {DAYS.map((d, i) => (
            <button type="button" key={d} onClick={() => toggle(form.days, i, (a) => setForm({ ...form, days: a.sort((x, y) => x - y) }))}
              className={`h-9 w-11 rounded-lg text-xs font-extrabold transition-colors ${form.days.length === 0 || form.days.includes(i) ? "bg-brand text-card" : "border border-line bg-bg text-ink/60"}`}>
              {d[0]}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] font-medium text-ink/60">{form.days.length === 0 ? "All days selected" : `${form.days.length} day(s) selected`}</p>
      </div>

      <div className={label}>
        Amenities
        <div className="mt-2 flex flex-wrap gap-2">
          {AMENITY_OPTIONS.map((a) => (
            <button type="button" key={a} onClick={() => toggle(form.amenities, a, (x) => setForm({ ...form, amenities: x }))}
              className={`rounded-full px-3.5 py-2 text-xs font-bold transition-colors ${form.amenities.includes(a) ? "bg-brand text-card" : "border border-line bg-bg text-ink/60 hover:border-brand/50"}`}>
              {a}
            </button>
          ))}
        </div>
      </div>

      <div className={label}>
        Photos <span className="normal-case opacity-60">(up to 3, image URLs)</span>
        <div className="mt-2 space-y-2">
          {form.photos.map((p, i) => (
            <input key={i} type="url" placeholder={`Photo ${i + 1} URL`} value={p}
              onChange={(e) => { const photos = [...form.photos]; photos[i] = e.target.value; setForm({ ...form, photos }); }}
              className={input} />
          ))}
        </div>
      </div>

      <button type="submit" disabled={busy}
        className="mt-7 w-full rounded-xl bg-brand px-5 py-4 font-extrabold text-card shadow-lg transition-all hover:scale-[1.01] hover:brightness-110 disabled:opacity-50">
        {busy ? "Saving…" : editing ? "Save changes" : "Publish listing"}
      </button>
    </form>
  );
}
