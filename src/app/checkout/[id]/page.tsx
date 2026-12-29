import { Suspense } from "react";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata = { title: "Checkout — SpareBay" };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <Checkout params={params} />
    </Suspense>
  );
}

async function Checkout({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CheckoutClient bookingId={id} />;
}
