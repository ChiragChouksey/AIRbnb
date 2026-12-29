import { NextResponse } from "next/server";
import { dbEnabled } from "@/db";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";
import { completeBooking, BookingError } from "@/lib/server/bookings";

/** Owner marks a confirmed booking complete → loyalty counting happens here. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "owner" && user.role !== "admin") return forbidden();
  const { id } = await ctx.params;
  try {
    const result = await completeBooking(id, user.id);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof BookingError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.code === "FORBIDDEN" ? 403 : e.code === "NOT_FOUND" ? 404 : 400 });
    }
    console.error("[api/bookings complete]", e);
    return NextResponse.json({ error: "Completion failed" }, { status: 500 });
  }
}
