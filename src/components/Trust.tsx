import { Reveal } from "./Reveal";

export function Trust() {
  const items = [
    {
      title: "Verified owners & property checks",
      body: "Owner identity and listing details are verified before a space goes live.",
    },
    {
      title: "Transparent pricing, always",
      body: "The full quote — including our commission — is shown before you confirm. No surge, no fine print.",
    },
    {
      title: "Reviews that mean something",
      body: "Two-way ratings after every completed booking keep both sides accountable.",
    },
    {
      title: "Human support",
      body: "A real team handles disputes, refunds, and access issues around the clock.",
    },
  ];

  return (
    <section id="trust" className="px-6 py-24 md:px-[6vw]">
      <Reveal>
        <p className="text-sm font-bold tracking-widest text-brand uppercase">Trust</p>
        <h2 className="mt-2 max-w-2xl text-4xl font-extrabold tracking-tight md:text-5xl">
          Built for trust, designed for the city.
        </h2>
      </Reveal>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it, i) => (
          <Reveal key={it.title} delay={i * 80}>
            <div className="h-full rounded-2xl border border-ink/10 bg-card p-6 transition-shadow hover:shadow-lg">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-xl">
                🛡️
              </div>
              <h3 className="font-extrabold">{it.title}</h3>
              <p className="mt-2 text-sm text-ink/60">{it.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
