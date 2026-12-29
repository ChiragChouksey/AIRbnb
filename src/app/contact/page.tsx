import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata = { title: "Contact — SpareBay" };

const CHANNELS = [
  { title: "General support", body: "Questions about bookings, payments or your account.", contact: "hello@sparebay.app" },
  { title: "Owner partnerships", body: "Listing programmes, bulk spaces and property managers.", contact: "owners@sparebay.app" },
  { title: "Trust & safety", body: "Report a listing, dispute or safety concern — we review every report.", contact: "trust@sparebay.app" },
];

export default function ContactPage() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <div className="px-5 pt-32 pb-20 md:px-[6vw]">
        <p className="text-xs font-extrabold tracking-[0.3em] text-brand uppercase">Contact</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-extrabold tracking-tight md:text-5xl">
          We&apos;re here to help.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-ink/60">
          Reach the right team directly — or check Help &amp; Support inside your dashboard for instant answers.
        </p>
        <div className="mt-12 grid gap-5 sm:grid-cols-3">
          {CHANNELS.map((c) => (
            <div key={c.title} className="rounded-2xl border border-line bg-card p-6 shadow-card">
              <h2 className="font-extrabold">{c.title}</h2>
              <p className="mt-2 text-sm text-ink/60">{c.body}</p>
              <a href={`mailto:${c.contact}`} className="mt-4 inline-block text-sm font-extrabold text-brand hover:underline">{c.contact}</a>
            </div>
          ))}
        </div>
        <div className="mt-10 rounded-2xl border border-line bg-card p-6 shadow-card">
          <h2 className="font-extrabold">Response times</h2>
          <ul className="mt-3 space-y-1.5 text-sm text-ink/60">
            <li>· Booking &amp; payment issues — same day</li>
            <li>· Listing verification — within 48 hours</li>
            <li>· Settlement questions — next business day</li>
          </ul>
          <Link href="/driver/help" className="mt-4 inline-block text-sm font-extrabold text-brand hover:underline">Open Help &amp; Support →</Link>
        </div>
      </div>
      <Footer />
    </main>
  );
}
