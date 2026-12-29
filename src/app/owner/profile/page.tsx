import { OwnerShell } from "@/components/shell/AppShell";
import { ProfilePanel } from "@/components/account/ProfilePanel";

export const metadata = { title: "Profile — SpareBay" };

export default function Page() {
  return (
    <OwnerShell title="Profile" subtitle="Account details and preferences">
      <ProfilePanel />
    </OwnerShell>
  );
}
