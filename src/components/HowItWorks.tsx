import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

export function HowItWorks() {
  return (
    <section id="how" className="bg-bg px-5 py-24 md:px-[6vw]">
      <SectionHeading
        eyebrow="How it works"
        title="Parking, peer-to-peer"
        subtitle="Drivers find and book in minutes. Owners earn from space that's sitting empty anyway."
      />
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Reveal
          delay={80}
          className="rounded-2xl border border-ink/10 bg-card p-8"
        >
          <p className="text-xs font-bold tracking-widest text-brand uppercase">
            For drivers
          </p>
          <h3 className="mt-2 text-2xl font-extrabold">
            Find parking without the circling.
          </h3>
          <ol className="mt-5 space-y-4">
            {[
              "Discover nearby parking in seconds",
              "Book an available space upfront",
              "Drive straight to your bay",
            ].map((s, i) => (
              <li key={s} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-extrabold text-card">
                  {i + 1}
                </span>
                <span className="pt-1 text-ink/70">{s}</span>
              </li>
            ))}
          </ol>
        </Reveal>
        <Reveal
          delay={160}
          className="rounded-2xl border border-accent/50 bg-card p-8 shadow-lg"
        >
          <p className="text-xs font-bold tracking-widest text-star uppercase">
            For parking owners
          </p>
          <h3 className="mt-2 text-2xl font-extrabold">
            Your empty space is inventory.
          </h3>
          <ol className="mt-5 space-y-4">
            {[
              "List your unused space in minutes",
              "Set availability and your own pricing",
              "Earn from every completed booking",
            ].map((s, i) => (
              <li key={s} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-extrabold text-ink">
                  {i + 1}
                </span>
                <span className="pt-1 text-ink/70">{s}</span>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}
