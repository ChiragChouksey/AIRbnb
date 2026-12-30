import { DriverShell } from "@/components/shell/AppShell";
import { RewardsDashboard } from "@/components/rewards/RewardsDashboard";

export const metadata = { title: "Rewards — Shriway" };

export default function Page() {
  return (
    <DriverShell title="Rewards" subtitle="Loyalty discounts and milestone vouchers">
      <RewardsDashboard />
    </DriverShell>
  );
}
