"use client";

export function Footer() {
  return (
    <footer className="border-t border-ink/10 px-6 py-10 md:px-[6vw]">
      <div className="flex flex-col items-center justify-between gap-4 text-sm text-ink/70 sm:flex-row">
        <p className="font-extrabold text-ink">
          Spare<span className="text-brand">Bay</span>
        </p>
        <p>© 2026 SpareBay — demo build. No real payments or bookings.</p>
        <div className="flex gap-5">
          <a href="#how" className="hover:text-ink">How it works</a>
          <a href="#market" className="hover:text-ink">Marketplace</a>
          <a href="#list" className="hover:text-ink">List a space</a>
          <a href="/dashboard" className="hover:text-ink">Driver dashboard</a>
          <a href="/owner" className="hover:text-ink">Owner dashboard</a>
          <a href="/rewards" className="hover:text-ink">Rewards</a>
          <a href="/login" className="hover:text-ink">Sign in</a>
        </div>
      </div>
    </footer>
  );
}
