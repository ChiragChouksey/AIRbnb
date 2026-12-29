import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-ink/10 px-6 py-10 md:px-[6vw]">
      <div className="flex flex-col items-center justify-between gap-4 text-sm text-ink/70 sm:flex-row">
        <p className="font-extrabold text-ink">
          Spare<span className="text-brand">Bay</span>
        </p>
        <p>© 2026 SpareBay — demo build. No real payments or bookings.</p>
        <div className="flex gap-5">
          <Link href="/how-it-works" className="hover:text-ink">How it works</Link>
          <Link href="/explore" className="hover:text-ink">Marketplace</Link>
          <Link href="/onboarding" className="hover:text-ink">List a space</Link>
          <Link href="/driver/dashboard" className="hover:text-ink">Driver</Link>
          <Link href="/owner/dashboard" className="hover:text-ink">Owner</Link>
          <Link href="/driver/rewards" className="hover:text-ink">Rewards</Link>
          <Link href="/login" className="hover:text-ink">Sign in</Link>
        </div>
      </div>
    </footer>
  );
}
