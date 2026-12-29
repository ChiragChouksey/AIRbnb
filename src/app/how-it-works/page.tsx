import { Navbar } from "@/components/Navbar";
import { HowItWorks } from "@/components/HowItWorks";
import { Trust } from "@/components/Trust";
import { Cta } from "@/components/Cta";
import { Footer } from "@/components/Footer";

export const metadata = { title: "How it works — SpareBay" };

const STEPS = [
  {
    n: "01",
    title: "Create your account",
    body: "Sign up with your email, verify a one-time code, and choose whether you're here to park or to earn.",
  },
  {
    n: "02",
    title: "Find or list a space",
    body: "Drivers browse live listings with transparent pricing. Owners publish a driveway, garage or bay in minutes.",
  },
  {
    n: "03",
    title: "Book & pay securely",
    body: "Reserve a slot and pay via Razorpay — UPI, cards, net banking or wallets. The booking confirms only after verified payment.",
  },
  {
    n: "04",
    title: "Park, review, earn loyalty",
    body: "Completed sessions build your discount cycle and milestone vouchers. Owners receive their 80% allocation with full settlement tracking.",
  },
];

export default function HowItWorksPage() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <div className="px-5 pt-32 pb-16 md:px-[6vw]">
        <p className="text-xs font-extrabold tracking-[0.3em] text-brand uppercase">How it works</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-extrabold tracking-tight md:text-5xl">
          Parking, peer-to-peer — in four steps.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-ink/60">
          SpareBay connects drivers who need parking with owners who have space to spare.
        </p>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-2xl border border-line bg-card p-6 shadow-card">
              <p className="text-3xl font-extrabold text-brand/30">{s.n}</p>
              <h2 className="mt-3 font-extrabold">{s.title}</h2>
              <p className="mt-2 text-sm text-ink/60">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
      <HowItWorks />
      <Trust />
      <Cta />
      <Footer />
    </main>
  );
}
