import { redirect } from "next/navigation";
import { dbEnabled } from "@/db";
import { getSessionUser } from "@/lib/server/session";

/**
 * Server-side guard for the driver section.
 * Demo mode (no DB) renders without auth — pages show honest demo data.
 */
export default async function DriverLayout({ children }: { children: React.ReactNode }) {
  if (dbEnabled) {
    const user = await getSessionUser();
    if (!user) redirect("/login");
    if (!user.onboarded) redirect("/onboarding");
  }
  return <>{children}</>;
}
