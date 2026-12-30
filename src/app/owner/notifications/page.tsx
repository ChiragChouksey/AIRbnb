import { OwnerShell } from "@/components/shell/AppShell";
import { NotificationsPanel } from "@/components/account/NotificationsPanel";

export const metadata = { title: "Notifications — Shriway" };

export default function Page() {
  return (
    <OwnerShell title="Notifications" subtitle="Booking and payout updates">
      <NotificationsPanel />
    </OwnerShell>
  );
}
