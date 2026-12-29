import { Suspense } from "react";
import { DriverShell } from "@/components/shell/AppShell";
import { ExploreClient } from "./ExploreClient";

export const metadata = { title: "Explore parking — SpareBay" };

export default function Page() {
  return (
    <DriverShell title="Explore parking" subtitle="Live listings, filters and instant booking">
      <Suspense>
        <ExploreClient />
      </Suspense>
    </DriverShell>
  );
}
