import { OwnerShell } from "@/components/shell/AppShell";
import { HelpPanel } from "@/components/account/HelpPanel";

export const metadata = { title: "Help & support — SpareBay" };

export default function Page() {
  return (
    <OwnerShell title="Help & Support" subtitle="Answers and contact channels">
      <HelpPanel />
    </OwnerShell>
  );
}
