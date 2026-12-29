"use client";

import Link from "next/link";

const TOPICS = [
  {
    title: "Bookings & payments",
    body: "Reservations are confirmed only after payment is verified. Pending bookings expire if unpaid; failed payments can be retried from My Bookings → Pay now.",
  },
  {
    title: "Cancellations & refunds",
    body: "Drivers can cancel pending or confirmed bookings from the booking detail page. Refunds are initiated by support and tracked on the payment record.",
  },
  {
    title: "Listings (owners)",
    body: "Pause or activate a listing anytime from My Listings. Spaces with active bookings can't be deleted — pause them instead.",
  },
  {
    title: "Loyalty & vouchers",
    body: "Completed bookings move you through the discount cycle. Milestone vouchers appear in Rewards and can be redeemed at checkout-eligible partners.",
  },
  {
    title: "Settlements",
    body: "Owner earnings are tracked as allocations first and bank payouts second. Settlement status is managed by the SpareBay team — see Settlements for progress.",
  },
  {
    title: "Account & security",
    body: "Your email is verified by a one-time code at signup. Never share your OTP or password — SpareBay staff will never ask for them.",
  },
];

export function HelpPanel() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
        <h2 className="font-extrabold">Help & Support</h2>
        <p className="mt-2 text-sm text-ink/60">
          Quick answers for the most common questions. For anything else, reach the team at{" "}
          <a href="mailto:hello@sparebay.app" className="font-bold text-brand hover:underline">hello@sparebay.app</a>.
        </p>
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        {TOPICS.map((t) => (
          <div key={t.title} className="rounded-2xl border border-line bg-card p-5 shadow-card">
            <h3 className="font-extrabold">{t.title}</h3>
            <p className="mt-1.5 text-sm text-ink/60">{t.body}</p>
          </div>
        ))}
      </div>
      <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
        <h3 className="font-extrabold">Still stuck?</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/contact" className="rounded-lg bg-brand px-4 py-2 text-sm font-extrabold text-card transition hover:brightness-110">
            Contact support
          </Link>
          <Link href="/how-it-works" className="rounded-lg border border-line px-4 py-2 text-sm font-bold transition hover:border-brand/50">
            How SpareBay works
          </Link>
        </div>
      </section>
    </div>
  );
}
