"use client";

import dynamic from "next/dynamic";

const OwnerDashboard = dynamic(
  () => import("@/components/owner/OwnerDashboard").then((m) => m.OwnerDashboard),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/50">Loading dashboard…</p>
      </main>
    ),
  }
);

export default function OwnerPage() {
  return <OwnerDashboard />;
}
