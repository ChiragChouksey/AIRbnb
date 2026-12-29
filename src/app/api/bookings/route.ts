import { NextResponse } from "next/server";
import { z } from "zod";
import { dbEnabled, getDb } from "@/db";
import { eq } from "drizzle-orm";
import { parkingSpaces, payments, user as userTable } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";
import { createBooking, BookingError } from "@/lib/server/bookings";
import { createRazorpayOrder, paymentsEnabled } from "@/lib/payments/razorpay";
import { emails } from "@/lib/email";

export async function GET(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  // ?view=customer|owner overrides the account's active mode — driver pages
  // always ask for their own bookings even while owner mode is active.
  const view = new URL(request.url).searchParams.get("view");
  const asOwner = view ? view === "owner" : user.activeMode === "owner";
  const { getUserBookings } = await import("@/lib/server/rewards");
  const rows = await getUserBookings(user.id, asOwner ? "owner" : "customer");
  return NextResponse.json({ bookings: rows, sandbox: !paymentsEnabled });
}

const createSchema = z.object({
  spaceId: z.string().uuid(),
  start: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)),
  end: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)),
});

export async function POST(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid booking data" }, { status: 400 });

  const start = new Date(parsed.data.start);
  const end = new Date(parsed.data.end);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return NextResponse.json({ error: "Invalid date/time" }, { status: 400 });
  }

  try {
    const { booking } = await createBooking({
      spaceId: parsed.data.spaceId,
      customerId: user.id,
      start,
      end,
    });

    // ── payment order ──
    if (paymentsEnabled) {
      const order = await createRazorpayOrder({
        amountInr: Number(booking.customerTotal),
        receipt: booking.id,
        notes: { bookingId: booking.id, customerId: user.id },
      });
      await getDb().insert(payments).values({
        bookingId: booking.id,
        razorpayOrderId: order.id,
        amount: String(booking.customerTotal),
        status: "created",
      });
      return NextResponse.json({
        booking,
        sandbox: false,
        payment: { orderId: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID },
      }, { status: 201 });
    }

    // Sandbox mode: no gateway configured — confirm directly, honestly labelled.
    const { confirmBooking } = await import("@/lib/server/bookings");
    const confirmed = await confirmBooking(booking.id);
    await getDb().insert(payments).values({
      bookingId: booking.id,
      razorpayOrderId: `sandbox-${booking.id}`,
      amount: String(booking.customerTotal),
      status: "created",
      method: "sandbox",
    });

    const [u] = await getDb().select({ email: userTable.email }).from(userTable).where(eq(userTable.id, user.id)).limit(1);
    const [space] = await getDb().select({ title: parkingSpaces.title }).from(parkingSpaces).where(eq(parkingSpaces.id, booking.spaceId)).limit(1);
    if (u) {
      void emails.bookingConfirmation(u.email, {
        ref: booking.id.slice(0, 8).toUpperCase(),
        space: space?.title ?? "Parking space",
        when: `${booking.startTime.toISOString()} → ${booking.endTime.toISOString()}`,
        total: `₹${booking.customerTotal} (sandbox — no real payment)`,
        bookingId: booking.id,
      }, user.id);
    }

    return NextResponse.json({ booking: confirmed, sandbox: true }, { status: 201 });
  } catch (e) {
    if (e instanceof BookingError) {
      const status = e.code === "SLOT_TAKEN" || e.code === "UNAVAILABLE" ? 409 : 400;
      return NextResponse.json({ error: e.message, code: e.code }, { status });
    }
    // Postgres exclusion constraint violation → slot taken
    if (e && typeof e === "object" && "code" in e && (e as { code?: string }).code === "23P01") {
      return NextResponse.json({ error: "That slot was just booked — pick another time.", code: "SLOT_TAKEN" }, { status: 409 });
    }
    console.error("[api/bookings POST]", e);
    return NextResponse.json({ error: "Booking failed" }, { status: 500 });
  }
}
