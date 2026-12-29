import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { profiles, user as userTable } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

/** GET /api/admin/users — admin only. Lists accounts with profile roles. */
export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const db = getDb();
  const rows = await db
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      emailVerified: userTable.emailVerified,
      createdAt: userTable.createdAt,
      role: profiles.role,
      phone: profiles.phone,
      suspended: profiles.suspended,
    })
    .from(userTable)
    .leftJoin(profiles, eq(profiles.userId, userTable.id))
    .orderBy(desc(userTable.createdAt))
    .limit(500);
  return NextResponse.json({ users: rows });
}
