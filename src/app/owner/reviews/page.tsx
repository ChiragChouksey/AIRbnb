import { OwnerShell } from "@/components/shell/AppShell";
import { OwnerReviews } from "@/components/owner/OwnerReviews";

export const metadata = { title: "Reviews — SpareBay" };

export default function Page() {
  return (
    <OwnerShell title="Reviews" subtitle="What drivers say about your spaces">
      <OwnerReviews />
    </OwnerShell>
  );
}
