import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookings, payments, parkingSpaces } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";
import { createRazorpayOrder, paymentsEnabled } from "@/lib/payments/razorpay";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Create (or reuse) a Razorpay order for an existing pending booking —
 * powers the dedicated checkout page and payment retries. The server is
 * the source of truth for the amount; the client never sends a price.
 */
export async function POST(_request: Request, ctx: Ctx) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  if (!paymentsEnabled) {
    return NextResponse.json({ error: "Payments are not configured", sandbox: true }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const db = getDb();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  if (!booking || booking.customerId !== user.id) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  if (booking.status !== "pending") {
    return NextResponse.json({ error: `Booking is ${booking.status} — nothing to pay` }, { status: 400 });
  }

  // Reuse a still-open order if one exists (avoids duplicate orders on retry).
  const existing = await db
    .select()
    .from(payments)
    .where(eq(payments.bookingId, booking.id))
    .orderBy(payments.createdAt)
    .limit(10);
  const openOrder = existing?.find((p) => p.status === "created" && p.razorpayOrderId);
  if (openOrder?.razorpayOrderId) {
    return NextResponse.json({
      orderId: openOrder.razorpayOrderId,
      amount: Math.round(Number(booking.customerTotal) * 100),
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID,
      reused: true,
    });
  }

  const order = await createRazorpayOrder({
    amountInr: Number(booking.customerTotal),
    receipt: booking.id,
    notes: { bookingId: booking.id, customerId: user.id },
  });
  await db.insert(payments).values({
    bookingId: booking.id,
    razorpayOrderId: order.id,
    amount: String(booking.customerTotal),
    status: "created",
  });

  const [space] = await db
    .select({ title: parkingSpaces.title })
    .from(parkingSpaces)
    .where(eq(parkingSpaces.id, booking.spaceId))
    .limit(1);

  return NextResponse.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    spaceTitle: space?.title ?? "Parking space",
  });
}
