import { headers } from "next/headers";
import { getAuth, authEnabled } from "@/lib/auth";
import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { eq } from "drizzle-orm";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "driver" | "owner" | "admin";
}

/** Returns the authenticated user + profile role, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!authEnabled) return null;
  try {
    const session = await getAuth().api.getSession({ headers: await headers() });
    const u = session?.user;
    if (!u) return null;
    const db = getDb();
    const [profile] = await db
      .select({ role: profiles.role, suspended: profiles.suspended })
      .from(profiles)
      .where(eq(profiles.userId, u.id))
      .limit(1);
    // Suspended accounts lose all API access immediately
    if (profile?.suspended) return null;
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: profile?.role ?? "driver",
    };
  } catch {
    return null;
  }
}

export function unauthorized() {
  return Response.json({ error: "Authentication required" }, { status: 401 });
}

export function forbidden() {
  return Response.json({ error: "Insufficient permissions" }, { status: 403 });
}
