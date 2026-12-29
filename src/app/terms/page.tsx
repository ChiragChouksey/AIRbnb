import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = { title: "Terms of Service — SpareBay" };

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-night text-ink">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h1 className="text-4xl font-black tracking-tight">Terms of Service</h1>
        <p className="mt-4 text-sm text-ink-soft">Last updated: January 2026</p>
        <div className="prose-invert mt-10 space-y-6 text-sm leading-relaxed text-ink-soft">
          <section>
            <h2 className="text-lg font-bold text-ink">1. The Service</h2>
            <p>SpareBay is a marketplace that connects drivers seeking parking with owners of underutilised parking spaces. We facilitate bookings and payments; we do not own, operate, or control the listed parking spaces.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">2. Accounts</h2>
            <p>You must provide accurate registration information and verify your email address. You are responsible for all activity under your account. One account may be used for both driver and owner experiences.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">3. Bookings and Payments</h2>
            <p>All bookings are subject to availability. Prices, discounts and fees are calculated server-side. Payments are processed by Razorpay; SpareBay never stores card, UPI, or banking credentials. Cancellation and refund terms are shown at the time of booking.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">4. Owners</h2>
            <p>Owners are responsible for the accuracy of listings, lawful ownership or authority to rent the space, and honouring confirmed bookings. Listings may be paused or removed for policy violations.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">5. Acceptable Use</h2>
            <p>You may not misuse the platform, attempt to bypass payment or verification systems, scrape listings at scale, or use the service for unlawful purposes.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">6. Liability</h2>
            <p>SpareBay is provided &quot;as is&quot;. To the maximum extent permitted by law, we are not liable for indirect or consequential damages arising from use of the marketplace.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">7. Changes</h2>
            <p>We may update these terms from time to time. Continued use of SpareBay after changes constitutes acceptance.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
