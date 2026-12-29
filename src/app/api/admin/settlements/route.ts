import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookings, parkingSpaces, settlements, user as userTable } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";
import { generateEligibleSettlements } from "@/lib/server/settlements";

/** GET /api/admin/settlements — all settlement records with context. */
export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const rows = await getDb()
    .select({
      id: settlements.id,
      bookingId: settlements.bookingId,
      ownerId: settlements.ownerId,
      amount: settlements.amount,
      status: settlements.status,
      reference: settlements.reference,
      settledAt: settlements.settledAt,
      notes: settlements.notes,
      createdAt: settlements.createdAt,
      ownerEmail: userTable.email,
      spaceTitle: parkingSpaces.title,
      customerTotal: bookings.customerTotal,
      bookingStatus: bookings.status,
    })
    .from(settlements)
    .innerJoin(bookings, eq(bookings.id, settlements.bookingId))
    .innerJoin(parkingSpaces, eq(parkingSpaces.id, bookings.spaceId))
    .innerJoin(userTable, eq(userTable.id, settlements.ownerId))
    .orderBy(desc(settlements.createdAt))
    .limit(500);
  return NextResponse.json({ settlements: rows });
}

/** POST /api/admin/settlements — scan for newly eligible bookings and create rows. */
export async function POST() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const result = await generateEligibleSettlements();
  return NextResponse.json(result);
}
