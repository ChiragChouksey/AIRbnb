export function Hero() {
  return (
    <header id="top" className="relative flex min-h-[92vh] flex-col justify-between px-6 pt-28 pb-16 md:px-[6vw]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-bg/80 to-transparent" />
      <div className="animate-rise pointer-events-auto max-w-xl self-start rounded-2xl border border-ink/15 bg-bg/85 p-8 shadow-2xl backdrop-blur-md">
        <p className="mb-3 inline-block rounded-full border border-accent/60 bg-accent/15 px-3 py-1 text-xs font-bold tracking-wide uppercase">
          Parking, peer-to-peer
        </p>
        <h1 className="text-[clamp(2.6rem,7vw,5rem)] leading-[0.95] font-extrabold tracking-tight">
          Your Parking Space.{" "}
          <span className="text-brand">Someone&rsquo;s Next Stop.</span>
        </h1>
        <p className="mt-5 max-w-md text-lg text-ink/70">
          Unlock unused parking spaces. Discover convenient parking. Turn empty
          spots into opportunities.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="/explore"
            className="rounded-xl bg-brand px-6 py-3.5 font-bold text-card shadow-lg transition-transform hover:scale-[1.03]"
          >
            Find Parking
          </a>
          <a
            href="/onboarding"
            className="rounded-xl border-2 border-brand px-6 py-3.5 font-bold text-brand transition-colors hover:bg-brand/10"
          >
            List Your Space
          </a>
        </div>
        <div className="mt-8 flex items-center gap-6 text-sm text-ink/60">
          <span>
            <strong className="text-ink">10+</strong> live bays in the demo city
          </span>
          <span>
            <strong className="text-ink">₹15–70</strong>/hr typical
          </span>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg/90 via-bg/40 to-transparent" />
      <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-ink/10 bg-card/85 px-4 py-2 text-xs font-bold tracking-widest text-ink/70 uppercase backdrop-blur">
        Scroll to explore ↓
      </div>
    </header>
  );
}
