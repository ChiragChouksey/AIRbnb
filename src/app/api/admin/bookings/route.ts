import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookingStatusEnum, bookings, parkingSpaces, user as userTable } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

/** GET /api/admin/bookings — admin only, all bookings with parties resolved. */
export async function GET(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const status = new URL(request.url).searchParams.get("status");
  const where = status && (bookingStatusEnum.enumValues as readonly string[]).includes(status)
    ? eq(bookings.status, status as (typeof bookingStatusEnum.enumValues)[number])
    : undefined;

  const db = getDb();
  const rows = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      startTime: bookings.startTime,
      endTime: bookings.endTime,
      customerTotal: bookings.customerTotal,
      ownerPayout: bookings.ownerPayout,
      platformRevenue: bookings.platformRevenue,
      loyaltyDiscount: bookings.loyaltyDiscount,
      settlementStatus: bookings.settlementStatus,
      createdAt: bookings.createdAt,
      spaceTitle: parkingSpaces.title,
      spaceId: parkingSpaces.id,
      customerEmail: userTable.email,
    })
    .from(bookings)
    .innerJoin(parkingSpaces, eq(parkingSpaces.id, bookings.spaceId))
    .innerJoin(userTable, eq(userTable.id, bookings.customerId))
    .where(where)
    .orderBy(desc(bookings.createdAt))
    .limit(500);
  return NextResponse.json({ bookings: rows });
}
