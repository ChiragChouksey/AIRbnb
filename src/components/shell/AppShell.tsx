"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { authClient } from "@/lib/auth-client";
import { usePlatformMode } from "@/lib/client-api";

export interface ShellNavItem {
  href: string;
  label: string;
  icon: string;
}

export const DRIVER_NAV: ShellNavItem[] = [
  { href: "/driver/dashboard", label: "Overview", icon: "📊" },
  { href: "/driver/explore", label: "Explore Parking", icon: "🔍" },
  { href: "/driver/bookings", label: "My Bookings", icon: "🗓️" },
  { href: "/driver/payments", label: "Payments", icon: "💳" },
  { href: "/driver/rewards", label: "Rewards", icon: "🎁" },
  { href: "/driver/notifications", label: "Notifications", icon: "🔔" },
  { href: "/driver/profile", label: "My Profile", icon: "👤" },
  { href: "/driver/help", label: "Help & Support", icon: "🛟" },
];

export const OWNER_NAV: ShellNavItem[] = [
  { href: "/owner/dashboard", label: "Overview", icon: "📊" },
  { href: "/owner/listings", label: "My Listings", icon: "🅿️" },
  { href: "/owner/listings/new", label: "Add Parking Space", icon: "➕" },
  { href: "/owner/bookings", label: "Booking Requests", icon: "🗓️" },
  { href: "/owner/earnings", label: "Earnings", icon: "💰" },
  { href: "/owner/settlements", label: "Settlements", icon: "🏦" },
  { href: "/owner/reviews", label: "Reviews", icon: "⭐" },
  { href: "/owner/notifications", label: "Notifications", icon: "🔔" },
  { href: "/owner/profile", label: "Profile", icon: "👤" },
  { href: "/owner/help", label: "Help & Support", icon: "🛟" },
];

/**
 * Shared sidebar shell for the driver and owner experiences.
 * In demo mode (no DB) it renders without auth and shows an honest badge.
 */
export function AppShell({
  mode,
  nav,
  title,
  subtitle,
  children,
}: {
  mode: "driver" | "owner";
  nav: ShellNavItem[];
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const platform = usePlatformMode();
  const { data: session } = authClient.useSession();
  const [name, setName] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  const live = platform.dbEnabled;

  useEffect(() => {
    if (!live || !session?.user) return;
    fetch("/api/profile")
      .then((r) => r.json())
      .then((p) => {
        if (p.fullName || p.name) setName(p.fullName ?? p.name);
      })
      .catch(() => {});
  }, [live, session?.user]);

  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setMobileOpen(false);
  }

  async function switchMode() {
    const target = mode === "driver" ? "owner" : "driver";
    setSwitching(true);
    try {
      const r = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: target }),
      });
      if (r.ok) router.push(target === "owner" ? "/owner/dashboard" : "/driver/dashboard");
      else router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/" className="flex items-center gap-2 px-5 pt-6 pb-4 text-xl font-extrabold tracking-tight">
        Spare<span className="text-brand">Bay</span>
      </Link>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {nav.map((item) => {
          const active = pathname === item.href || (item.href !== `/${mode}/dashboard` && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                active ? "bg-brand/15 text-brand" : "text-ink/70 hover:bg-ink/5 hover:text-ink"
              }`}
            >
              <span aria-hidden>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-line p-4">
        {live && session?.user ? (
          <>
            <p className="truncate px-1 text-xs font-bold text-ink/60">{name || session.user.email}</p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={switchMode}
                disabled={switching}
                className="flex-1 rounded-lg border border-line bg-card px-3 py-2 text-xs font-extrabold transition hover:border-brand/50 disabled:opacity-50"
                title={mode === "driver" ? "Switch to owner mode" : "Switch to driver mode"}
              >
                {switching ? "…" : mode === "driver" ? "⇄ Owner mode" : "⇄ Driver mode"}
              </button>
              <button
                onClick={() => authClient.signOut({}).then(() => router.push("/"))}
                className="rounded-lg border border-line bg-card px-3 py-2 text-xs font-extrabold transition hover:border-red-500/50"
              >
                Sign out
              </button>
            </div>
          </>
        ) : (
          <Link
            href="/login"
            className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-extrabold text-card transition hover:brightness-110"
          >
            Sign in for live data
          </Link>
        )}
        <Link href="/" className="mt-2 block px-1 text-xs font-bold text-ink/50 hover:text-ink">
          ← Back to site
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-bg">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-card/60 backdrop-blur lg:block">
        {sidebar}
      </aside>

      {/* mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-bg/90 px-4 backdrop-blur lg:hidden">
        <button
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-lg"
        >
          ☰
        </button>
        <Link href="/" className="text-lg font-extrabold tracking-tight">
          Spare<span className="text-brand">Bay</span>
        </Link>
        <span className="ml-auto rounded-full bg-ink/10 px-2.5 py-1 text-[10px] font-extrabold tracking-wide uppercase">
          {mode} {live ? "" : "· demo"}
        </span>
      </div>

      {/* mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-night/50 lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-line bg-card lg:hidden"
            >
              {sidebar}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* content */}
      <div className="flex min-w-0 flex-1 flex-col pt-14 lg:ml-64 lg:pt-0">
        <header className="sticky top-0 z-20 hidden items-center gap-4 border-b border-line bg-bg/85 px-8 py-4 backdrop-blur lg:flex">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">{title}</h1>
            {subtitle && <p className="text-xs text-ink/60">{subtitle}</p>}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {!live && (
              <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-extrabold tracking-wide text-amber-700 uppercase">
                Demo mode — sign in for live data
              </span>
            )}
            {live && mode === "owner" && (
              <Link href="/owner/listings/new" className="rounded-lg bg-brand px-4 py-2 text-xs font-extrabold text-card transition hover:brightness-110">
                + Add listing
              </Link>
            )}
            {live && mode === "driver" && (
              <Link href="/driver/explore" className="rounded-lg bg-brand px-4 py-2 text-xs font-extrabold text-card transition hover:brightness-110">
                Find parking
              </Link>
            )}
          </div>
        </header>
        <main className="flex-1 px-5 py-6 md:px-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}

export function DriverShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <AppShell mode="driver" nav={DRIVER_NAV} title={title} subtitle={subtitle}>
      {children}
    </AppShell>
  );
}

export function OwnerShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <AppShell mode="owner" nav={OWNER_NAV} title={title} subtitle={subtitle}>
      {children}
    </AppShell>
  );
}
