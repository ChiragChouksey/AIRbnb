import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookings, parkingSpaces, settlements } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

/** Settlement/payout records for the owner's bookings. Read-only — payouts are admin-managed. */
export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "owner" && user.role !== "admin") return forbidden();

  const db = getDb();
  const rows = await db
    .select({
      id: settlements.id,
      bookingId: settlements.bookingId,
      amount: settlements.amount,
      status: settlements.status,
      reference: settlements.reference,
      settledAt: settlements.settledAt,
      notes: settlements.notes,
      createdAt: settlements.createdAt,
      spaceTitle: parkingSpaces.title,
      bookingStatus: bookings.status,
      customerTotal: bookings.customerTotal,
      ownerPayout: bookings.ownerPayout,
      startTime: bookings.startTime,
      endTime: bookings.endTime,
    })
    .from(settlements)
    .innerJoin(bookings, eq(settlements.bookingId, bookings.id))
    .innerJoin(parkingSpaces, eq(bookings.spaceId, parkingSpaces.id))
    .where(user.role === "admin" ? undefined : eq(settlements.ownerId, user.id))
    .orderBy(desc(settlements.createdAt))
    .limit(200);

  return NextResponse.json({ settlements: rows });
}
