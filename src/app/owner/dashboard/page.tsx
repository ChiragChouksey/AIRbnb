import { Suspense } from "react";
import { OwnerShell } from "@/components/shell/AppShell";
import { OwnerOverview } from "@/components/owner/OwnerOverview";

export const metadata = { title: "Owner dashboard — Shriway" };

export default function Page() {
  return (
    <OwnerShell title="Overview" subtitle="Listings, bookings and earnings at a glance">
      <Suspense>
        <OwnerOverview />
      </Suspense>
    </OwnerShell>
  );
}
