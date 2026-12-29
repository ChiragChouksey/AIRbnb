import { Suspense } from "react";
import { OwnerShell } from "@/components/shell/AppShell";
import { OwnerListingForm } from "@/components/owner/OwnerListingForm";

export const metadata = { title: "Edit listing — SpareBay" };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <OwnerShell title="Edit listing" subtitle="Update pricing, availability and details">
      <OwnerListingForm spaceId={id} />
    </OwnerShell>
  );
}
