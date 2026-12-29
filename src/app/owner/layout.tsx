import { redirect } from "next/navigation";
import { dbEnabled } from "@/db";
import { getSessionUser } from "@/lib/server/session";

/** Server-side guard for the owner section — owner or admin role required when live. */
export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  if (dbEnabled) {
    const user = await getSessionUser();
    if (!user) redirect("/login");
    if (!user.onboarded) redirect("/onboarding");
    if (user.role !== "owner" && user.role !== "admin") redirect("/driver/dashboard");
  }
  return <>{children}</>;
}
