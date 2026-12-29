import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const ITEMS = [
  {
    icon: "🪪",
    title: "Owner verification",
    body: "Every host completes identity checks before their first listing goes live. Badge displayed on verified profiles.",
    status: "planned" as const,
  },
  {
    icon: "🏢",
    title: "Property verification",
    body: "We confirm the space exists and matches its listing — photos, access notes and spot dimensions are reviewed.",
    status: "planned" as const,
  },
  {
    icon: "💰",
    title: "Transparent pricing",
    body: "The full quote — owner charge, platform markup, any loyalty discount — is shown before you confirm. Live in this demo.",
    status: "live" as const,
  },
  {
    icon: "📋",
    title: "Booking confirmations",
    body: "Every reservation gets a reference code and a written record for both driver and owner.",
    status: "live" as const,
  },
  {
    icon: "⭐",
    title: "Reviews & ratings",
    body: "Two-way ratings after completed sessions keep hosts and drivers accountable.",
    status: "planned" as const,
  },
  {
    icon: "🛟",
    title: "Human support",
    body: "A real team handles access issues, disputes and refunds — not just a chatbot.",
    status: "planned" as const,
  },
];

export function Trust() {
  return (
    <section id="trust" className="bg-bg px-5 py-24 md:px-[6vw]">
      <SectionHeading
        eyebrow="Trust & transparency"
        title="Built for trust, designed for the city."
        subtitle="Here's exactly what SpareBay does today in this demo — and what's on the launch roadmap."
      />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ITEMS.map((it, i) => (
          <Reveal key={it.title} delay={i * 60}>
            <div className="flex h-full flex-col rounded-2xl border border-line bg-card p-6 shadow-card transition-shadow hover:shadow-lift">
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-xl">
                  {it.icon}
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wider uppercase ${
                    it.status === "live"
                      ? "bg-free/15 text-free"
                      : "bg-ink/10 text-ink/70"
                  }`}
                >
                  {it.status === "live" ? "● Live in demo" : "○ Planned"}
                </span>
              </div>
              <h3 className="mt-4 font-extrabold">{it.title}</h3>
              <p className="mt-2 flex-1 text-sm text-ink/60">{it.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal delay={200}>
        <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-ink/70">
          This is a demo build: bookings are simulated locally, no payments are
          processed, and verification programmes launch with the public beta.
        </p>
      </Reveal>
    </section>
  );
}
