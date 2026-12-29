import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookings, payments, user as userTable } from "@/db/schema";
import { verifyWebhookSignature, paymentsEnabled } from "@/lib/payments/razorpay";
import { confirmBooking, failBookingPayment } from "@/lib/server/bookings";
import { emails } from "@/lib/email";
import { inArray } from "drizzle-orm";

/**
 * Razorpay webhook — the authoritative payment signal.
 * Configure in Razorpay dashboard: URL = <site>/api/payments/razorpay/webhook,
 * secret = RAZORPAY_WEBHOOK_SECRET, events: payment.captured, payment.failed.
 */
export async function POST(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  // Signature required whenever a webhook secret is configured; without any
  // Razorpay config at all we refuse to process (no silent fake success).
  if (!paymentsEnabled || !process.env.RAZORPAY_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Payments not configured" }, { status: 503 });
  }
  if (!verifyWebhookSignature(raw, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let event: { event?: string; payload?: { payment?: { entity?: Record<string, unknown> } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  const entity = event.payload?.payment?.entity ?? {};
  const orderId = entity.order_id as string | undefined;
  const paymentId = entity.id as string | undefined;
  if (!orderId) return NextResponse.json({ ok: true }); // unrelated event

  const db = getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.razorpayOrderId, orderId)).limit(1);
  if (!payment) return NextResponse.json({ ok: true }); // unknown order — ack anyway

  // Idempotency: already terminal → no-op.
  if (payment.status === "captured" || payment.status === "refunded") {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  if (event.event === "payment.captured") {
    await db
      .update(payments)
      .set({
        status: "captured",
        razorpayPaymentId: paymentId ?? payment.razorpayPaymentId,
        method: (entity.method as string) ?? payment.method,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));
    try {
      const booking = await confirmBooking(payment.bookingId);
      const [b] = await db.select().from(bookings).where(eq(bookings.id, payment.bookingId)).limit(1);
      const users = await db.select({ id: userTable.id, email: userTable.email }).from(userTable).where(inArray(userTable.id, [b.customerId, b.ownerId]));
      const cust = users.find((u) => u.id === b.customerId);
      if (cust) {
        void emails.paymentSuccess(cust.email, { ref: b.id.slice(0, 8).toUpperCase(), amount: `₹${b.customerTotal}`, bookingId: b.id }, cust.id);
      }
      void booking;
    } catch (e) {
      console.error("[webhook] confirm failed", e);
    }
  } else if (event.event === "payment.failed") {
    await db.update(payments).set({ status: "failed", updatedAt: new Date() }).where(eq(payments.id, payment.id));
    await failBookingPayment(payment.bookingId);
    const [b] = await db.select().from(bookings).where(eq(bookings.id, payment.bookingId)).limit(1);
    const users = await db.select({ id: userTable.id, email: userTable.email }).from(userTable).where(eq(userTable.id, b.customerId)).limit(1);
    if (users[0]) void emails.paymentFailed(users[0].email, { ref: b.id.slice(0, 8).toUpperCase(), bookingId: b.id }, users[0].id);
  }

  return NextResponse.json({ ok: true });
}
