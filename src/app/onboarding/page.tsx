"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { authClient } from "@/lib/auth-client";
import { usePlatformMode } from "@/lib/client-api";

export default function OnboardingPage() {
  const router = useRouter();
  const platform = usePlatformMode();
  const { data: session, isPending } = authClient.useSession();
  const [busy, setBusy] = useState<"driver" | "owner" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ onboarded: boolean; activeMode: string } | null>(null);

  const live = platform.dbEnabled;

  useEffect(() => {
    if (!platform.ready || isPending) return;
    if (live && !session?.user) { router.replace("/login"); return; }
    if (live) {
      fetch("/api/onboarding")
        .then((r) => r.json())
        .then((d) => {
          if (d.onboarded) {
            router.replace(d.activeMode === "owner" ? "/owner/dashboard" : "/driver/dashboard");
          } else {
            setStatus(d);
          }
        })
        .catch(() => setStatus({ onboarded: false, activeMode: "driver" }));
    }
  }, [platform.ready, isPending, live, session, router]);

  async function choose(mode: "driver" | "owner") {
    if (!live) {
      // Demo mode — no persistence; go to the demo dashboard.
      router.push(mode === "owner" ? "/owner/dashboard" : "/driver/dashboard");
      return;
    }
    setBusy(mode);
    setError(null);
    try {
      const r = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (r.ok) {
        router.push(mode === "owner" ? "/owner/dashboard" : "/driver/dashboard");
      } else {
        const d = await r.json().catch(() => ({}));
        setError(d.error ?? "Could not save your choice — try again.");
        setBusy(null);
      }
    } catch {
      setError("Network error — try again.");
      setBusy(null);
    }
  }

  if (!platform.ready || isPending || (live && status === null && !error)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/60">Loading…</p>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-5 py-16">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgb(245_158_11/0.08),transparent_50%),radial-gradient(circle_at_80%_80%,rgb(31_79_216/0.08),transparent_50%)]" />
      <div className="relative w-full max-w-3xl">
        <div className="text-center">
          <p className="text-xs font-extrabold tracking-[0.3em] text-brand uppercase">Welcome to SpareBay</p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight md:text-5xl">
            What would you like to do?
          </h1>
          <p className="mx-auto mt-3 max-w-md text-ink/60">
            Choose how you want to use SpareBay. You can access both experiences later.
          </p>
        </div>

        {error && (
          <p className="mx-auto mt-6 max-w-md rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-center text-sm font-semibold text-red-600">{error}</p>
        )}
        {!live && (
          <p className="mx-auto mt-6 max-w-md rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-center text-xs font-semibold text-amber-700">
            Demo mode — your choice isn&apos;t saved yet. Accounts activate once the database is configured.
          </p>
        )}

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <motion.button
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            onClick={() => choose("driver")}
            disabled={busy !== null}
            className="group rounded-3xl border border-line bg-card p-8 text-left shadow-card transition-all hover:-translate-y-1 hover:border-brand/50 hover:shadow-lift disabled:opacity-60"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-3xl transition-transform group-hover:scale-110">🚗</div>
            <h2 className="mt-5 text-xl font-extrabold">Find a Parking Space</h2>
            <p className="mt-2 text-sm text-ink/60">
              Discover available parking spaces, compare prices, and book a convenient spot for your vehicle.
            </p>
            <p className="mt-5 text-sm font-extrabold text-brand">
              {busy === "driver" ? "Setting up…" : "Continue as Driver →"}
            </p>
          </motion.button>

          <motion.button
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            onClick={() => choose("owner")}
            disabled={busy !== null}
            className="group rounded-3xl border border-line bg-card p-8 text-left shadow-card transition-all hover:-translate-y-1 hover:border-accent/60 hover:shadow-lift disabled:opacity-60"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/20 text-3xl transition-transform group-hover:scale-110">🏢</div>
            <h2 className="mt-5 text-xl font-extrabold">List My Parking Space</h2>
            <p className="mt-2 text-sm text-ink/60">
              Turn your unused driveway, garage, or parking bay into an income-generating opportunity.
            </p>
            <p className="mt-5 text-sm font-extrabold text-ink">
              {busy === "owner" ? "Setting up…" : "Continue as Parking Owner →"}
            </p>
          </motion.button>
        </div>

        <p className="mt-8 text-center text-xs text-ink/50">
          Already have an account? <Link href="/login" className="font-bold text-brand hover:underline">Sign in</Link> — we&apos;ll take you to your dashboard.
        </p>
      </div>
    </main>
  );
}
