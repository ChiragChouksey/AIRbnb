"use client";

import dynamic from "next/dynamic";

const RewardsDashboard = dynamic(
  () =>
    import("@/components/rewards/RewardsDashboard").then(
      (m) => m.RewardsDashboard
    ),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/60">Loading rewards…</p>
      </main>
    ),
  }
);

export default function RewardsPage() {
  return <RewardsDashboard />;
}
