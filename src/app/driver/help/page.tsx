import { DriverShell } from "@/components/shell/AppShell";
import { HelpPanel } from "@/components/account/HelpPanel";

export const metadata = { title: "Help & support — Shriway" };

export default function Page() {
  return (
    <DriverShell title="Help & Support" subtitle="Answers and contact channels">
      <HelpPanel />
    </DriverShell>
  );
}
