import { Suspense } from "react";
import { ParkingDetail } from "@/components/ParkingDetail";

export const metadata = { title: "Parking space — SpareBay" };

export default function ParkingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ParkingDetail id={id} />;
}
