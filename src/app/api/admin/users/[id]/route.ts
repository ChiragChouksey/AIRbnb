import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { profiles } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

const schema = z.object({
  role: z.enum(["driver", "owner", "admin"]).optional(),
  suspended: z.boolean().optional(),
});

/** PATCH /api/admin/users/[id] — admin only; cannot change own role. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const admin = await getSessionUser();
  if (!admin) return unauthorized();
  if (admin.role !== "admin") return forbidden();

  const { id } = await params;
  if (id === admin.id) {
    return NextResponse.json({ error: "You cannot change your own role." }, { status: 400 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (!parsed.data.role && parsed.data.suspended === undefined)) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const db = getDb();
  const [existing] = await db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.userId, id)).limit(1);
  const set: { role?: "driver" | "owner" | "admin"; suspended?: boolean } = {};
  if (parsed.data.role) set.role = parsed.data.role;
  if (parsed.data.suspended !== undefined) set.suspended = parsed.data.suspended;
  if (existing) {
    await db.update(profiles).set(set).where(eq(profiles.userId, id));
  } else if (parsed.data.role) {
    // Only create a profile when a role is being assigned — suspension alone
    // can't apply to an account with no profile row.
    await db.insert(profiles).values({ userId: id, role: parsed.data.role, suspended: parsed.data.suspended ?? false });
  } else {
    return NextResponse.json({ error: "User has no profile" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, ...set });
}
