import { Reveal } from "./Reveal";

export function Cta() {
  return (
    <section className="bg-bg px-6 pt-10 pb-28 md:px-[6vw]">
      <div className="relative overflow-hidden rounded-3xl bg-night px-8 py-16 text-center text-night-ink md:px-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, #1f4fd8 0%, transparent 45%), radial-gradient(circle at 80% 80%, #f2b705 0%, transparent 40%)",
          }}
        />
        <Reveal className="relative">
          <h2 className="mx-auto max-w-2xl text-4xl font-extrabold tracking-tight md:text-6xl">
            Make Every Empty Parking Space Count.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-night-ink/70">
            Join the marketplace where drivers find parking and owners earn from
            the space they already own.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href="/explore"
              className="rounded-xl bg-accent px-7 py-3.5 font-extrabold text-night transition-transform hover:scale-[1.03]"
            >
              Find a Parking Space
            </a>
            <a
              href="/onboarding"
              className="rounded-xl border-2 border-night-ink/30 px-7 py-3.5 font-extrabold text-night-ink transition-colors hover:bg-night-ink/10"
            >
              Start Listing Your Space
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
