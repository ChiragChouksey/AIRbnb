"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { authClient } from "@/lib/auth-client";

const links = [
  { href: "/explore", label: "Explore Parking" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const signedIn = !!session?.user;

  // lock body scroll while the mobile menu is open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <nav className="fixed inset-x-0 top-0 z-50 border-b border-ink/10 bg-bg/85 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 md:px-8">
          <Link href="/" className="text-xl font-extrabold tracking-tight">
            Spare<span className="text-brand">Bay</span>
          </Link>

          <div className="hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors hover:bg-ink/5 hover:text-ink ${
                  pathname === l.href ? "text-ink" : "text-ink/70"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div className="ml-auto hidden items-center gap-2 lg:flex">
            {signedIn ? (
              <Link
                href="/dashboard"
                className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-card shadow-sm transition-all hover:shadow-md hover:brightness-110"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-4 py-2 text-sm font-bold text-ink/80 transition-colors hover:bg-ink/5"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-card shadow-sm transition-all hover:shadow-md hover:brightness-110"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* mobile toggle */}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="ml-auto flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-lg border border-ink/10 bg-card/80 lg:hidden"
          >
            <span
              className={`h-0.5 w-5 bg-ink transition-transform ${open ? "translate-y-1 rotate-45" : ""}`}
            />
            <span className={`h-0.5 w-5 bg-ink ${open ? "opacity-0" : ""}`} />
            <span
              className={`h-0.5 w-5 bg-ink transition-transform ${open ? "-translate-y-1 -rotate-45" : ""}`}
            />
          </button>
        </div>
      </nav>

      {/* mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-x-0 top-16 z-40 border-b border-ink/10 bg-bg/95 backdrop-blur-lg lg:hidden"
          >
            <div className="flex flex-col gap-1 px-5 py-4">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-4 py-3 text-base font-bold text-ink/80 transition-colors hover:bg-ink/5"
                >
                  {l.label}
                </Link>
              ))}
              <div className="mt-2 flex gap-2 border-t border-ink/10 pt-4">
                {signedIn ? (
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-xl bg-brand px-4 py-3 text-center font-bold text-card"
                  >
                    Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/login"
                      onClick={() => setOpen(false)}
                      className="flex-1 rounded-xl border border-ink/15 px-4 py-3 text-center font-bold"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/signup"
                      onClick={() => setOpen(false)}
                      className="flex-1 rounded-xl bg-brand px-4 py-3 text-center font-bold text-card"
                    >
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
