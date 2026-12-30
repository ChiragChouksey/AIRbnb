import { DriverShell } from "@/components/shell/AppShell";
import { DriverPayments } from "@/components/driver/DriverPayments";

export const metadata = { title: "Payments — Shriway" };

export default function Page() {
  return (
    <DriverShell title="Payments" subtitle="Every charge, processed securely by Razorpay">
      <DriverPayments />
    </DriverShell>
  );
}
