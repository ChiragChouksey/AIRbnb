import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookings, parkingSpaces, payments, user as userTable } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

/** GET /api/admin/payments — admin only, payment records joined to bookings. */
export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const db = getDb();
  const rows = await db
    .select({
      id: payments.id,
      status: payments.status,
      amount: payments.amount,
      currency: payments.currency,
      method: payments.method,
      razorpayOrderId: payments.razorpayOrderId,
      razorpayPaymentId: payments.razorpayPaymentId,
      createdAt: payments.createdAt,
      bookingId: bookings.id,
      bookingStatus: bookings.status,
      customerTotal: bookings.customerTotal,
      ownerPayout: bookings.ownerPayout,
      platformRevenue: bookings.platformRevenue,
      spaceTitle: parkingSpaces.title,
      customerEmail: userTable.email,
    })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .innerJoin(parkingSpaces, eq(parkingSpaces.id, bookings.spaceId))
    .innerJoin(userTable, eq(userTable.id, bookings.customerId))
    .orderBy(desc(payments.createdAt))
    .limit(500);
  return NextResponse.json({ payments: rows });
}
