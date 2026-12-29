import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = { title: "Privacy Policy — SpareBay" };

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-night text-ink">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h1 className="text-4xl font-black tracking-tight">Privacy Policy</h1>
        <p className="mt-4 text-sm text-ink-soft">Last updated: January 2026</p>
        <div className="prose-invert mt-10 space-y-6 text-sm leading-relaxed text-ink-soft">
          <section>
            <h2 className="text-lg font-bold text-ink">1. What We Collect</h2>
            <p>We collect account details (name, email), profile information, booking and payment records, listing data you publish, and usage data necessary to operate the marketplace.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">2. What We Never Collect</h2>
            <p>We never store raw card numbers, UPI PINs, or banking credentials. Payments are handled entirely by Razorpay&apos;s PCI-compliant checkout.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">3. How We Use Data</h2>
            <p>Your data is used to operate bookings, process payments, send transactional emails via Resend, power loyalty rewards, prevent fraud, and improve the service. We do not sell personal data.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">4. Sharing</h2>
            <p>We share data only with processors required to run the service — Neon (database), Resend (email), and Razorpay (payments) — under their respective terms.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">5. Your Rights</h2>
            <p>You may access, correct, or request deletion of your personal data by contacting support. Some records must be retained for legal and accounting purposes.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">6. Security</h2>
            <p>Data is encrypted in transit, access is role-gated server-side, and secrets are never exposed to the client.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
