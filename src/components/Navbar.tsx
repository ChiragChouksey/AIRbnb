"use client";

import { useEffect, useState } from "react";

const links = [
  { href: "#how", label: "How it works" },
  { href: "#market", label: "Find parking" },
  { href: "#list", label: "List your space" },
  { href: "#trust", label: "Trust" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-4 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border px-5 py-3 transition-all duration-300 ${
        scrolled
          ? "border-ink/10 bg-card/90 shadow-lg backdrop-blur-md"
          : "border-transparent bg-bg/70 backdrop-blur-sm"
      }`}
    >
      <a href="#top" className="mr-auto text-xl font-extrabold tracking-tight">
        Spare<span className="text-brand">Bay</span>
      </a>
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          className="text-sm font-semibold text-ink/70 transition-colors hover:text-ink"
        >
          {l.label}
        </a>
      ))}
      <a
        href="#market"
        className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-card transition-transform hover:scale-[1.03]"
      >
        Book now
      </a>
    </nav>
  );
}
