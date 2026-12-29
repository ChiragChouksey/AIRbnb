import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata = { title: "About — SpareBay" };

const VALUES = [
  { title: "Peer-to-peer, not predatory", body: "SpareBay lets neighbours monetise empty driveways and garages instead of building more concrete." },
  { title: "Radical price transparency", body: "Every quote shows the owner charge, the platform markup and any loyalty discount before you pay. The 80/20 split of the collected amount is applied after discounts — no hidden fees." },
  { title: "Trust by design", body: "Email-verified accounts, role separation enforced server-side, Razorpay-verified payments and an auditable settlement ledger." },
  { title: "Built in the open", body: "A real Next.js + Neon + Better Auth + Razorpay stack — the same architecture a production marketplace would run on." },
];

export default function AboutPage() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <div className="px-5 pt-32 pb-20 md:px-[6vw]">
        <p className="text-xs font-extrabold tracking-[0.3em] text-brand uppercase">About SpareBay</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-extrabold tracking-tight md:text-5xl">
          The city is full of empty parking. We make it useful.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-ink/60">
          SpareBay is a peer-to-peer parking marketplace. Drivers find and book verified spaces in seconds;
          owners turn unused driveways, garages and lots into income — with transparent 80/20 revenue sharing
          and real settlement tracking.
        </p>
        <div className="mt-14 grid gap-5 sm:grid-cols-2">
          {VALUES.map((v) => (
            <div key={v.title} className="rounded-2xl border border-line bg-card p-6 shadow-card">
              <h2 className="font-extrabold">{v.title}</h2>
              <p className="mt-2 text-sm text-ink/60">{v.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-wrap gap-3">
          <Link href="/explore" className="rounded-xl bg-brand px-6 py-3.5 font-extrabold text-card transition hover:brightness-110">Explore parking</Link>
          <Link href="/signup" className="rounded-xl border-2 border-brand px-6 py-3.5 font-extrabold text-brand transition hover:bg-brand/10">Create account</Link>
        </div>
      </div>
      <Footer />
    </main>
  );
}
