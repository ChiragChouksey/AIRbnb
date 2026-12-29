import { DriverShell } from "@/components/shell/AppShell";
import { DriverPayments } from "@/components/driver/DriverPayments";

export const metadata = { title: "Payments — SpareBay" };

export default function Page() {
  return (
    <DriverShell title="Payments" subtitle="Every charge, processed securely by Razorpay">
      <DriverPayments />
    </DriverShell>
  );
}
