import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { notifications } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";

export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const rows = await getDb()
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
  return NextResponse.json({ notifications: rows });
}

/** POST { ids?: string[] } — mark notifications read (own only). */
export async function POST(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const body = await request.json().catch(() => ({}));
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x: unknown) => typeof x === "string") : null;

  const db = getDb();
  const where = ids?.length
    ? and(eq(notifications.userId, user.id), inArray(notifications.id, ids))
    : eq(notifications.userId, user.id);
  await db.update(notifications).set({ read: true }).where(where);
  return NextResponse.json({ ok: true });
}
