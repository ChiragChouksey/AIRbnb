"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { BookingPanel, LiveReviews, Stars } from "./Marketplace";
import { useMarketplace } from "@/lib/useMarketplace";
import { SEED_SPACES, FALLBACK_SPACE_PHOTO } from "@/lib/data";
import type { ParkingSpace } from "@/lib/types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ParkingDetail({ id }: { id: string }) {
  const mk = useMarketplace();
  const [space, setSpace] = useState<ParkingSpace | null>(null);
  const [loading, setLoading] = useState(true);
  const [photo, setPhoto] = useState(0);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      if (UUID_RE.test(id)) {
        // DB-backed listing
        try {
          const r = await fetch(`/api/listings/${id}`);
          const d = await r.json();
          if (alive && d.space) setSpace(d.space as ParkingSpace);
        } catch { /* fall through to not-found */ }
      } else {
        // demo/seed listing
        const seed = SEED_SPACES.find((s) => s.id === id) ?? mk.spaces.find((s) => s.id === id) ?? null;
        if (alive) setSpace(seed);
      }
      if (alive) setLoading(false);
    }, 0);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <Navbar />
        <p className="font-extrabold text-ink/60">Loading listing…</p>
      </main>
    );
  }

  if (!space) {
    return (
      <main className="min-h-screen bg-bg">
        <Navbar />
        <div className="mx-auto max-w-lg px-5 pt-40 pb-24 text-center">
          <p className="text-4xl">🅿️</p>
          <h1 className="mt-4 text-2xl font-extrabold">Listing not found</h1>
          <p className="mt-2 text-sm text-ink/60">It may have been removed or paused by the owner.</p>
          <Link href="/explore" className="mt-6 inline-block rounded-xl bg-brand px-6 py-3 text-sm font-extrabold text-card">Browse parking</Link>
        </div>
        <Footer />
      </main>
    );
  }

  const photos = space.photos ?? [];
  const isLive = UUID_RE.test(space.id);

  return (
    <main className="min-h-screen bg-bg">
      <Navbar />
      <div className="mx-auto max-w-6xl px-5 pt-24 pb-20 md:px-8">
        <Link href="/explore" className="text-sm font-bold text-ink/60 hover:text-ink">← Back to explore</Link>

        {/* gallery */}
        <div className="relative mt-4 aspect-[16/8] overflow-hidden rounded-3xl border border-line bg-ink/10">
          {photos[photo] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photos[photo]}
              alt={space.title}
              className="h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.src = FALLBACK_SPACE_PHOTO;
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-7xl">🅿️</div>
          )}
          <div className="absolute top-4 left-4 flex gap-2">
            <span className="rounded-full bg-night/80 px-3 py-1.5 text-xs font-bold text-white backdrop-blur capitalize">{space.type}</span>
            {!space.available && <span className="rounded-full bg-busy/90 px-3 py-1.5 text-xs font-bold text-white">Paused</span>}
          </div>
          {photos.length > 1 && (
            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
              {photos.map((_, i) => (
                <button key={i} onClick={() => setPhoto(i)} aria-label={`Photo ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${i === photo ? "w-6 bg-white" : "w-2 bg-white/50"}`} />
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
          <div>
            <p className="text-xs font-extrabold tracking-widest text-brand uppercase">{space.area}{space.city ? `, ${space.city}` : ""} · {space.distanceKm} km</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{space.title}</h1>
            <p className="mt-1 text-sm text-ink/60">{space.address}</p>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1.5">
                <Stars rating={space.rating} /> {space.rating} ({space.reviewCount})
              </span>
              <span className="rounded-full bg-ink/10 px-3 py-1.5 capitalize">{(space.spotSize ?? "standard").replace("-", " ")} spot</span>
              {space.vehicle.map((v) => (
                <span key={v} className="rounded-full bg-ink/10 px-3 py-1.5 capitalize">{v.replace("-", " ")}</span>
              ))}
              {space.availableDays && (
                <span className="rounded-full bg-ink/10 px-3 py-1.5">{space.availableDays.map((d) => DAY_NAMES[d]).join(" · ")}</span>
              )}
              {(space.openTime || space.closeTime) && (
                <span className="rounded-full bg-ink/10 px-3 py-1.5">{space.openTime ?? "24h"}–{space.closeTime ?? "24h"}</span>
              )}
            </div>

            <p className="mt-6 text-ink/70">{space.description}</p>

            {space.amenities.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {space.amenities.map((a) => (
                  <span key={a} className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink/60">✓ {a}</span>
                ))}
              </div>
            )}

            {space.owner && (
              <div className="mt-6 flex items-center gap-4 rounded-2xl border border-line bg-card/70 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand font-extrabold text-white">{space.owner.name[0]}</div>
                <div className="flex-1">
                  <p className="font-extrabold">
                    {space.owner.name}
                    {space.owner.verified && <span className="ml-2 text-xs font-bold text-free">✓ Verified owner</span>}
                  </p>
                  <p className="text-xs text-ink/70">Host since {space.owner.since} · {space.owner.trips} trips · replies {space.owner.responseTime}</p>
                </div>
                <div className="text-right">
                  <Stars rating={space.owner.rating} />
                  <p className="text-xs font-bold">{space.owner.rating}</p>
                </div>
              </div>
            )}

            {isLive ? (
              <LiveReviews spaceId={space.id} />
            ) : (
              space.reviews && space.reviews.length > 0 && (
                <div className="mt-8">
                  <h3 className="font-extrabold">Recent reviews</h3>
                  <div className="mt-3 space-y-3">
                    {space.reviews.map((r) => (
                      <div key={r.id} className="rounded-xl border border-line bg-card p-4">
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
          </div>

          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <p className="text-3xl font-extrabold text-brand">₹{space.pricePerHour}</p>
                <p className="text-xs text-ink/60">per hour{space.pricePerDay ? ` · ₹${space.pricePerDay}/day` : ""}</p>
              </div>
              {space.available && <span className="rounded-full bg-free/15 px-3 py-1 text-xs font-extrabold text-free">Available</span>}
            </div>
            <BookingPanel space={space} mk={mk} />
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
