import { OwnerShell } from "@/components/shell/AppShell";
import { OwnerSettlements } from "@/components/owner/OwnerSettlements";

export const metadata = { title: "Settlements — SpareBay" };

export default function Page() {
  return (
    <OwnerShell title="Settlements" subtitle="Payout status for your allocated earnings">
      <OwnerSettlements />
    </OwnerShell>
  );
}
