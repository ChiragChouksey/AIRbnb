import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { parkingSpaces } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";
import { cancelBooking, BookingError } from "@/lib/server/bookings";
import { emails } from "@/lib/email";
import { user as userTable } from "@/db/schema";
import { inArray } from "drizzle-orm";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  try {
    const b = await cancelBooking(id, user.id, user.role === "owner" || user.role === "admin");
    // cancellation email (best-effort)
    const db = getDb();
    const [space] = await db.select({ title: parkingSpaces.title }).from(parkingSpaces).where(eq(parkingSpaces.id, b.spaceId)).limit(1);
    const users = await db.select({ id: userTable.id, email: userTable.email }).from(userTable).where(inArray(userTable.id, [b.customerId]));
    const email = users[0]?.email;
    if (email) void emails.bookingCancelled(email, { ref: b.id.slice(0, 8).toUpperCase(), space: space?.title ?? "Parking space", bookingId: b.id });
    return NextResponse.json({ booking: b });
  } catch (e) {
    if (e instanceof BookingError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.code === "FORBIDDEN" ? 403 : e.code === "NOT_FOUND" ? 404 : 400 });
    }
    console.error("[api/bookings cancel]", e);
    return NextResponse.json({ error: "Cancel failed" }, { status: 500 });
  }
}
