import { DriverShell } from "@/components/shell/AppShell";
import { DriverBookings } from "@/components/driver/DriverBookings";

export const metadata = { title: "My bookings — SpareBay" };

export default function Page() {
  return (
    <DriverShell title="My bookings" subtitle="Upcoming, completed and cancelled reservations">
      <DriverBookings />
    </DriverShell>
  );
}
