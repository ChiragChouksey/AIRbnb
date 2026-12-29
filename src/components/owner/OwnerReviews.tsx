"use client";

import { useOwnerReviews } from "@/lib/useOwnerData";
import { usePlatformMode } from "@/lib/client-api";
import { fmtDateTime } from "@/lib/useAccountData";

export function OwnerReviews() {
  const platform = usePlatformMode();
  const { reviews, error } = useOwnerReviews();

  if (!platform.ready) return <p className="font-extrabold text-ink/60">Loading…</p>;
  if (!platform.dbEnabled) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
        <p className="text-3xl">⭐</p>
        <p className="mt-2 text-sm text-ink/60">Reviews appear here once the database is live — drivers review spaces after completed bookings.</p>
      </div>
    );
  }
  if (error) return <p className="font-bold text-red-500">{error}</p>;

  const list = reviews ?? [];
  const visible = list.filter((r) => !r.hidden);
  const avg = visible.length ? (visible.reduce((s, r) => s + r.rating, 0) / visible.length).toFixed(1) : "—";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
        <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">Average rating</p>
        <p className="mt-1 text-3xl font-extrabold">{avg} <span className="text-base text-ink/50">/ 5</span></p>
        <p className="mt-1 text-xs text-ink/60">{visible.length} visible review{visible.length === 1 ? "" : "s"} across your listings</p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center">
          <p className="font-bold">No reviews yet</p>
          <p className="mt-1 text-sm text-ink/60">Drivers can review your spaces after a completed parking session.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={r.id} className={`rounded-2xl border border-line bg-card p-5 shadow-card ${r.hidden ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{r.authorName}</p>
                  <p className="text-xs text-ink/60">{r.spaceTitle} · {fmtDateTime(r.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-star">{"★".repeat(r.rating)}<span className="text-ink/25">{"★".repeat(5 - r.rating)}</span></span>
                  {r.hidden && <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-ink/60">Hidden by moderation</span>}
                </div>
              </div>
              <p className="mt-2 text-sm text-ink/70">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
