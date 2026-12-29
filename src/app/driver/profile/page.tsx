import { DriverShell } from "@/components/shell/AppShell";
import { ProfilePanel } from "@/components/account/ProfilePanel";

export const metadata = { title: "My profile — SpareBay" };

export default function Page() {
  return (
    <DriverShell title="My profile" subtitle="Account details and preferences">
      <ProfilePanel />
    </DriverShell>
  );
}
