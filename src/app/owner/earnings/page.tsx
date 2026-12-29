import { OwnerShell } from "@/components/shell/AppShell";
import { OwnerEarnings } from "@/components/owner/OwnerEarnings";

export const metadata = { title: "Earnings — SpareBay" };

export default function Page() {
  return (
    <OwnerShell title="Earnings" subtitle="Your 80% allocation ledger across bookings">
      <OwnerEarnings />
    </OwnerShell>
  );
}
