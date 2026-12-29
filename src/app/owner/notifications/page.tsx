import { OwnerShell } from "@/components/shell/AppShell";
import { NotificationsPanel } from "@/components/account/NotificationsPanel";

export const metadata = { title: "Notifications — SpareBay" };

export default function Page() {
  return (
    <OwnerShell title="Notifications" subtitle="Booking and payout updates">
      <NotificationsPanel />
    </OwnerShell>
  );
}
