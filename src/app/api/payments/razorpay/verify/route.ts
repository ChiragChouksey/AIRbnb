import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { payments, user as userTable } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";
import { verifyPaymentSignature, paymentsEnabled } from "@/lib/payments/razorpay";
import { confirmBooking, BookingError } from "@/lib/server/bookings";
import { emails } from "@/lib/email";

const schema = z.object({
  bookingId: z.string().uuid(),
  orderId: z.string().min(4),
  paymentId: z.string().min(4),
  signature: z.string().min(8),
});

/**
 * Verify a Razorpay checkout callback. The signature is HMAC-SHA256 of
 * `order_id|payment_id` keyed with the key secret — client success alone
 * is never trusted.
 */
export async function POST(request: Request) {
  if (!dbEnabled || !paymentsEnabled) {
    return NextResponse.json({ error: "Payments are not configured" }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  const { bookingId, orderId, paymentId, signature } = parsed.data;

  if (!verifyPaymentSignature({ orderId, paymentId, signature })) {
    return NextResponse.json({ error: "Payment signature verification failed" }, { status: 400 });
  }

  const db = getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.razorpayOrderId, orderId)).limit(1);
  if (!payment || payment.bookingId !== bookingId) {
    return NextResponse.json({ error: "Payment/booking mismatch" }, { status: 400 });
  }
  if (payment.status === "captured") {
    return NextResponse.json({ ok: true, alreadyProcessed: true }); // idempotent
  }

  await db
    .update(payments)
    .set({ status: "captured", razorpayPaymentId: paymentId, method: "razorpay", updatedAt: new Date() })
    // method refined by webhook (upi/card/netbanking/…) when it arrives
    .where(eq(payments.id, payment.id));

  try {
    const booking = await confirmBooking(bookingId);
    const [u] = await db.select({ id: userTable.id, email: userTable.email }).from(userTable).where(eq(userTable.id, user.id)).limit(1);
    if (u) {
      void emails.paymentSuccess(u.email, { ref: booking.id.slice(0, 8).toUpperCase(), amount: `₹${booking.customerTotal}`, bookingId: booking.id }, u.id);
      void emails.bookingConfirmation(u.email, {
        ref: booking.id.slice(0, 8).toUpperCase(),
        space: booking.spaceId,
        when: `${booking.startTime.toISOString()} → ${booking.endTime.toISOString()}`,
        total: `₹${booking.customerTotal}`,
        bookingId: booking.id,
      }, u.id);
    }
    return NextResponse.json({ ok: true, booking });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[payments/verify]", e);
    return NextResponse.json({ error: "Confirmation failed" }, { status: 500 });
  }
}
