import { redirect } from "next/navigation";
import { dbEnabled } from "@/db";
import { getSessionUser } from "@/lib/server/session";

/** Admin section guard — demo mode renders the demo admin console. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (dbEnabled) {
    const user = await getSessionUser();
    if (!user) redirect("/login");
    if (user.role !== "admin") redirect("/driver/dashboard");
  }
  return <>{children}</>;
}
