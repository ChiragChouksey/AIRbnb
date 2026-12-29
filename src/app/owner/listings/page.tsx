import { OwnerShell } from "@/components/shell/AppShell";
import { OwnerListings } from "@/components/owner/OwnerListings";

export const metadata = { title: "My listings — SpareBay" };

export default function Page() {
  return (
    <OwnerShell title="My listings" subtitle="Manage, pause and edit your parking spaces">
      <OwnerListings />
    </OwnerShell>
  );
}
