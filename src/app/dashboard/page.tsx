"use client";

import dynamic from "next/dynamic";

const DriverDashboard = dynamic(
  () => import("@/components/dashboard/DriverDashboard").then((m) => m.DriverDashboard),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/60">Loading dashboard…</p>
      </main>
    ),
  }
);

export default function DashboardPage() {
  return <DriverDashboard />;
}
