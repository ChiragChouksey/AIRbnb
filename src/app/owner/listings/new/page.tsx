import { OwnerShell } from "@/components/shell/AppShell";
import { OwnerListingForm } from "@/components/owner/OwnerListingForm";

export const metadata = { title: "Add parking space — SpareBay" };

export default function Page() {
  return (
    <OwnerShell title="Add parking space" subtitle="Publish a new listing to the marketplace">
      <OwnerListingForm />
    </OwnerShell>
  );
}
