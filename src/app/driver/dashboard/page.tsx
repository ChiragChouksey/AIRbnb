import { DriverShell } from "@/components/shell/AppShell";
import { DriverOverview } from "@/components/driver/DriverOverview";

export const metadata = { title: "Driver dashboard — SpareBay" };

export default function Page() {
  return (
    <DriverShell title="Overview" subtitle="Your bookings, loyalty and quick actions">
      <DriverOverview />
    </DriverShell>
  );
}
