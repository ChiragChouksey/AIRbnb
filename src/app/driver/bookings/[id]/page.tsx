import { Suspense } from "react";
import { DriverShell } from "@/components/shell/AppShell";
import { DriverBookingDetail } from "@/components/driver/DriverBookingDetail";

export const metadata = { title: "Booking details — SpareBay" };

export default function Page() {
  return (
    <Suspense>
      <DriverShell title="Booking details" subtitle="Reference, pricing, payment and receipt">
        <DriverBookingDetail />
      </DriverShell>
    </Suspense>
  );
}
