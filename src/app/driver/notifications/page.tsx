import { DriverShell } from "@/components/shell/AppShell";
import { NotificationsPanel } from "@/components/account/NotificationsPanel";

export const metadata = { title: "Notifications — SpareBay" };

export default function Page() {
  return (
    <DriverShell title="Notifications" subtitle="Booking, payment and reward updates">
      <NotificationsPanel />
    </DriverShell>
  );
}
