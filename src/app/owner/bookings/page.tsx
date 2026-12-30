import { OwnerShell } from "@/components/shell/AppShell";
import { OwnerBookings } from "@/components/owner/OwnerBookings";

export const metadata = { title: "Booking requests — Shriway" };

export default function Page() {
  return (
    <OwnerShell title="Booking requests" subtitle="Approve, complete or decline driver bookings">
      <OwnerBookings />
    </OwnerShell>
  );
}
