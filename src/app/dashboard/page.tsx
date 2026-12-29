import { redirect } from "next/navigation";
import { dbEnabled } from "@/db";
import { getSessionUser } from "@/lib/server/session";

/** Role-aware dashboard redirect — sends each user to their active experience. */
export default async function DashboardRedirect() {
  if (!dbEnabled) redirect("/driver/dashboard");
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.onboarded) redirect("/onboarding");
  if (user.role === "admin") redirect("/admin");
  redirect(user.activeMode === "owner" ? "/owner/dashboard" : "/driver/dashboard");
}
