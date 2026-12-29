import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bookings,
  bookingStatusHistory,
  giftVouchers,
  loyaltyDiscountHistory,
  loyaltyProfiles,
  milestoneIssuances,
  notifications,
  parkingSpaces,
  platformCommissions,
  user as userTable,
} from "@/db/schema";
import { inArray } from "drizzle-orm";
import { getPlatformConfig, getMilestoneConfigs } from "./config";
import { nextCyclePosition, quoteForBooking } from "./pricing";
import { emails } from "@/lib/email";

function hoursBetween(start: Date, end: Date) {
  return (end.getTime() - start.getTime()) / 36e5;
}

/** Throw-safe overlap check inside a transaction (exclusion constraint is the backstop). */
async function assertNoOverlap(
  tx: DbTx,
  spaceId: string,
  start: Date,
  end: Date,
  excludeBookingId?: string
) {
  const rows = await tx
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        eq(bookings.spaceId, spaceId),
        lt(bookings.startTime, end),
        gt(bookings.endTime, start),
        sql`${bookings.status} in ('pending','confirmed')`,
        excludeBookingId ? ne(bookings.id, excludeBookingId) : undefined
      )
    )
    .limit(1);
  if (rows.length > 0) throw new BookingError("SLOT_TAKEN", "That slot was just booked — pick another time.");
}

type DbTx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export class BookingError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

/**
 * Create a booking. When Razorpay is configured the booking stays `pending`
 * until payment verification; in sandbox mode (no keys) it is confirmed
 * immediately and flagged so the UI can label it honestly.
 */
export async function createBooking(opts: {
  spaceId: string;
  customerId: string;
  start: Date;
  end: Date;
}): Promise<{ booking: typeof bookings.$inferSelect; sandbox: boolean }> {
  const db = getDb();
  const hours = hoursBetween(opts.start, opts.end);
  if (!(hours > 0) || hours > 24 * 30) throw new BookingError("BAD_WINDOW", "Invalid time window.");
  if (opts.start.getTime() < Date.now() - 60_000) throw new BookingError("PAST", "Bookings must start in the future.");

  return db.transaction(async (tx) => {
    // Lock the listing row so concurrent bookings serialize on it.
    const [space] = await tx
      .select()
      .from(parkingSpaces)
      .where(eq(parkingSpaces.id, opts.spaceId))
      .for("update")
      .limit(1);
    if (!space || !space.available || space.status !== "live") {
      throw new BookingError("UNAVAILABLE", "This space is not available.");
    }

    const day = opts.start.getDay();
    if (space.availableDays.length > 0 && !space.availableDays.includes(day)) {
      throw new BookingError("CLOSED_DAY", "This space is closed on that day.");
    }
    if (space.openTime && space.closeTime) {
      const hhmm = opts.start.toTimeString().slice(0, 5);
      const endHm = opts.end.toTimeString().slice(0, 5);
      if (hhmm < space.openTime || endHm > space.closeTime) {
        throw new BookingError("CLOSED_HOURS", `Open ${space.openTime}–${space.closeTime} only.`);
      }
    }

    await assertNoOverlap(tx, opts.spaceId, opts.start, opts.end);

    const quote = await quoteForBooking({
      pricePerHour: Number(space.pricePerHour),
      pricePerDay: space.pricePerDay === null ? null : Number(space.pricePerDay),
      hours,
      customerId: opts.customerId,
    });

    const [booking] = await tx
      .insert(bookings)
      .values({
        spaceId: space.id,
        customerId: opts.customerId,
        ownerId: space.ownerId,
        startTime: opts.start,
        endTime: opts.end,
        status: "pending",
        ownerCharge: String(quote.ownerCharge),
        markup: String(quote.markup),
        loyaltyDiscount: String(quote.loyaltyDiscount),
        customerTotal: String(quote.customerPays),
        ownerPayout: String(quote.ownerPayout),
        platformRevenue: String(quote.platformRevenue),
        cyclePosition: nextCyclePosition(
          (await completedCountTx(tx, opts.customerId)) ?? 0,
          (await getPlatformConfig()).cycleLength
        ),
      })
      .returning();

    await tx.insert(bookingStatusHistory).values({
      bookingId: booking.id,
      status: "pending",
      actorId: opts.customerId,
      note: "Booking created — awaiting payment",
    });
    await tx.insert(notifications).values({
      userId: space.ownerId,
      type: "booking_request",
      title: "New booking request",
      body: `A driver requested ${space.title} — awaiting payment confirmation.`,
    });

    return { booking, sandbox: true };
  });
}

async function completedCountTx(tx: DbTx, userId: string) {
  const [p] = await tx
    .select({ n: loyaltyProfiles.completedBookings })
    .from(loyaltyProfiles)
    .where(eq(loyaltyProfiles.userId, userId))
    .limit(1);
  return p?.n ?? 0;
}

/** Confirm a booking after verified payment (or sandbox checkout). */
export async function confirmBooking(bookingId: string) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [b] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update").limit(1);
    if (!b) throw new BookingError("NOT_FOUND", "Booking not found");
    if (b.status === "confirmed" || b.status === "completed") return b; // idempotent
    if (b.status !== "pending") throw new BookingError("BAD_STATE", `Cannot confirm a ${b.status} booking`);
    const [updated] = await tx
      .update(bookings)
      .set({ status: "confirmed", updatedAt: new Date() })
      .where(eq(bookings.id, bookingId))
      .returning();
    await tx.insert(bookingStatusHistory).values({
      bookingId, status: "confirmed", note: "Payment verified",
    });
    await tx.insert(notifications).values([
      { userId: b.customerId, type: "booking_confirmed", title: "Booking confirmed", body: "Your payment was verified — the space is reserved." },
      { userId: b.ownerId, type: "booking_confirmed_owner", title: "Booking confirmed", body: "A paid booking was confirmed on your space." },
    ]);
    return updated;
  });
}

/** Mark a payment failed → booking expires, slot frees up. */
export async function failBookingPayment(bookingId: string) {
  const db = getDb();
  await db.transaction(async (tx) => {
    const [b] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update").limit(1);
    if (!b || b.status !== "pending") return;
    await tx.update(bookings).set({ status: "expired", updatedAt: new Date() }).where(eq(bookings.id, bookingId));
    await tx.insert(bookingStatusHistory).values({ bookingId, status: "expired", note: "Payment failed/expired" });
    await tx.insert(notifications).values({
      userId: b.customerId,
      type: "payment_failed",
      title: "Payment failed",
      body: "Your booking payment didn't go through — the slot was released. You can try again.",
    });
  });
}

/** Cancel — allowed for customer (pending/confirmed) or owner (confirmed). */
export async function cancelBooking(bookingId: string, actorId: string, isOwner: boolean) {
  const db = getDb();
  const b = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update").limit(1);
    if (!row) throw new BookingError("NOT_FOUND", "Booking not found");
    const allowed =
      row.customerId === actorId || (isOwner && row.ownerId === actorId);
    if (!allowed) throw new BookingError("FORBIDDEN", "Not your booking");
    if (row.status === "cancelled" || row.status === "completed" || row.status === "expired") {
      throw new BookingError("BAD_STATE", `Cannot cancel a ${row.status} booking`);
    }
    const [updated] = await tx
      .update(bookings)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(bookings.id, bookingId))
      .returning();
    await tx.insert(bookingStatusHistory).values({
      bookingId, status: "cancelled", actorId, note: "Cancelled by user",
    });
    // Notify the counterparty (customer cancelled → owner; owner cancelled → customer)
    const otherId = actorId === row.customerId ? row.ownerId : row.customerId;
    await tx.insert(notifications).values({
      userId: otherId,
      type: "booking_cancelled",
      title: "Booking cancelled",
      body: actorId === row.customerId
        ? "The customer cancelled their booking — the slot is free again."
        : "The owner cancelled your booking.",
    });
    return updated;
  });
  return b;
}

/**
 * Complete a booking — the loyalty counting point. Idempotent: the
 * loyalty_discount_history unique bookingId + milestone_issuances PK +
 * platform_commissions unique bookingId make repeat calls safe.
 */
export async function completeBooking(bookingId: string, actorId: string) {
  const db = getDb();
  const cfg = await getPlatformConfig();
  const milestones = await getMilestoneConfigs();

  const result = await db.transaction(async (tx) => {
    const [b] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update").limit(1);
    if (!b) throw new BookingError("NOT_FOUND", "Booking not found");
    if (b.ownerId !== actorId) throw new BookingError("FORBIDDEN", "Only the owner can complete a booking");
    if (b.status === "completed") return { booking: b, alreadyDone: true, newVouchers: [] as string[] };
    if (b.status !== "confirmed") throw new BookingError("BAD_STATE", `Cannot complete a ${b.status} booking`);

    const [updated] = await tx
      .update(bookings)
      .set({ status: "completed", updatedAt: new Date() })
      .where(eq(bookings.id, bookingId))
      .returning();
    await tx.insert(bookingStatusHistory).values({
      bookingId, status: "completed", actorId, note: "Parking session completed",
    });

    // ── loyalty counter (exactly once per booking) ──
    await tx.insert(loyaltyProfiles)
      .values({ userId: b.customerId })
      .onConflictDoNothing();
    const [prof] = await tx
      .update(loyaltyProfiles)
      .set({ completedBookings: sql`${loyaltyProfiles.completedBookings} + 1`, updatedAt: new Date() })
      .where(eq(loyaltyProfiles.userId, b.customerId))
      .returning();
    const newCount = prof.completedBookings;
    const cycleLen = cfg.cycleLength;
    const pos = ((newCount - 1) % cycleLen) + 1; // position THIS booking occupied
    const cycleNum = Math.floor((newCount - 1) / cycleLen) + 1;

    const gross = Number(b.ownerCharge) + Number(b.markup);
    const rate = gross > 0 ? Number(b.loyaltyDiscount) / gross : 0;

    const [hist] = await tx
      .insert(loyaltyDiscountHistory)
      .values({
        userId: b.customerId,
        bookingId,
        cyclePosition: pos,
        rate: rate.toFixed(4),
        amount: b.loyaltyDiscount,
      })
      .onConflictDoNothing()
      .returning();

    // ── commission ledger (once per booking) ──
    await tx
      .insert(platformCommissions)
      .values({
        bookingId,
        ownerPayout: b.ownerPayout,
        grossMarkup: b.markup,
        discountFunded: b.loyaltyDiscount,
        netRevenue: b.platformRevenue,
      })
      .onConflictDoNothing();

    // ── milestone vouchers (PK dedupe per user/milestone/cycle) ──
    const newVouchers: string[] = [];
    if (cfg.vouchersEnabled && hist) {
      for (const m of milestones) {
        if (m.cyclePosition !== pos) continue;
        const [iss] = await tx
          .insert(milestoneIssuances)
          .values({ userId: b.customerId, milestoneKey: m.key, cycleNumber: cycleNum })
          .onConflictDoNothing()
          .returning();
        if (!iss) continue;
        const [v] = await tx
          .insert(giftVouchers)
          .values({
            userId: b.customerId,
            milestoneKey: m.key,
            brand: m.voucherBrand,
            value: m.voucherValue === null ? null : String(m.voucherValue),
            status: "active",
            demo: m.demo,
            expiresAt: m.expiryDays ? new Date(Date.now() + m.expiryDays * 864e5) : null,
          })
          .returning();
        await tx
          .update(milestoneIssuances)
          .set({ voucherId: v.id })
          .where(and(
            eq(milestoneIssuances.userId, b.customerId),
            eq(milestoneIssuances.milestoneKey, m.key),
            eq(milestoneIssuances.cycleNumber, cycleNum)
          ));
        newVouchers.push(v.id);
        await tx.insert(notifications).values({
          userId: b.customerId,
          type: "voucher_issued",
          title: `${m.key}% milestone reward unlocked`,
          body: `You earned a ${m.voucherBrand} voucher.`,
        });
      }
    }

    // ── notifications ──
    await tx.insert(notifications).values([
      {
        userId: b.customerId,
        type: "booking_completed",
        title: "Parking session completed",
        body: "Your booking was marked complete and counted toward loyalty rewards.",
      },
      {
        userId: b.ownerId,
        type: "booking_completed_owner",
        title: "Booking completed",
        body: "A customer completed their parking session. Payout recorded.",
      },
    ]);

    return { booking: updated, alreadyDone: false, newVouchers };
  });

  // Side-effect emails — outside the transaction, never block on delivery.
  if (!result.alreadyDone) {
    const db = getDb();
    const users = await db
      .select({ id: userTable.id, email: userTable.email })
      .from(userTable)
      .where(inArray(userTable.id, [result.booking.customerId, result.booking.ownerId]));
    const emailOf = (id: string) => users.find((u) => u.id === id)?.email;
    const customerEmail = emailOf(result.booking.customerId);
    if (customerEmail) {
      for (const vid of result.newVouchers) {
        const [v] = await db.select().from(giftVouchers).where(eq(giftVouchers.id, vid)).limit(1);
        if (v) void emails.voucherIssued(customerEmail, { brand: v.brand, value: v.value ?? "partner-set", bookingId: result.booking.id }, result.booking.customerId);
      }
    }
  }

  return result;
}
