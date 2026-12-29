import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { emailLogs } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

/** GET /api/admin/emails — admin only, email delivery log (no OTP bodies stored). */
export async function GET(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get("limit")) || 100, 500);
  const rows = await getDb()
    .select()
    .from(emailLogs)
    .orderBy(desc(emailLogs.createdAt))
    .limit(limit);
  return NextResponse.json({ emails: rows });
}
