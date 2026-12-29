import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bookings,
  giftVouchers,
  loyaltyDiscountHistory,
  loyaltyProfiles,
  milestoneIssuances,
  parkingSpaces,
  payments,
} from "@/db/schema";
import { getPlatformConfig, getMilestoneConfigs } from "./config";
import { nextCyclePosition } from "./pricing";
import { lastCompletedPosition } from "@/lib/rewards";

/** Full rewards payload for the customer dashboard. */
export async function getCustomerRewards(userId: string) {
  const db = getDb();
  const cfg = await getPlatformConfig();
  const milestones = await getMilestoneConfigs();

  const [profile] = await db
    .select()
    .from(loyaltyProfiles)
    .where(eq(loyaltyProfiles.userId, userId))
    .limit(1);
  const completed = profile?.completedBookings ?? 0;

  const vouchers = await db
    .select()
    .from(giftVouchers)
    .where(eq(giftVouchers.userId, userId))
    .orderBy(desc(giftVouchers.issuedAt));

  const issuances = await db
    .select()
    .from(milestoneIssuances)
    .where(eq(milestoneIssuances.userId, userId));

  const history = await db
    .select()
    .from(loyaltyDiscountHistory)
    .where(eq(loyaltyDiscountHistory.userId, userId))
    .orderBy(desc(loyaltyDiscountHistory.createdAt))
    .limit(50);

  const cycleLen = cfg.cycleLength;
  const pos = nextCyclePosition(completed, cycleLen); // position of NEXT booking
  const lastPos = lastCompletedPosition(completed, cycleLen); // position of last completed
  const cycleNum = Math.floor(completed / cycleLen) + 1;
  const doneThrough = completed % cycleLen;

  const milestoneStatus = milestones.map((m) => ({
    ...m,
    reached: m.cyclePosition <= lastPos,
    issued: issuances.some(
      (i) => i.milestoneKey === m.key && i.cycleNumber === cycleNum
    ),
    voucher: vouchers.find(
      (v) =>
        v.milestoneKey === m.key &&
        issuances.some(
          (i) =>
            i.milestoneKey === m.key &&
            i.cycleNumber === cycleNum &&
            i.voucherId === v.id
        )
    ),
  }));

  const nextRate = cfg.enabled ? (cfg.discountSchedule[String(pos)] ?? 0) : 0;

  return {
    completedBookings: completed,
    cycleLength: cycleLen,
    cycleNumber: cycleNum,
    positionInCycle: pos,
    doneThrough,
    nextDiscountRate: nextRate,
    discountSchedule: cfg.discountSchedule,
    vouchersEnabled: cfg.vouchersEnabled,
    milestones: milestoneStatus,
    vouchers,
    discountHistory: history,
  };
}

export async function getUserBookings(userId: string, role: "customer" | "owner") {
  const db = getDb();
  const col = role === "customer" ? bookings.customerId : bookings.ownerId;
  const rows = await db
    .select({
      id: bookings.id,
      spaceId: bookings.spaceId,
      spaceTitle: parkingSpaces.title,
      spaceAddress: parkingSpaces.address,
      startTime: bookings.startTime,
      endTime: bookings.endTime,
      status: bookings.status,
      customerTotal: bookings.customerTotal,
      ownerCharge: bookings.ownerCharge,
      markup: bookings.markup,
      ownerPayout: bookings.ownerPayout,
      platformRevenue: bookings.platformRevenue,
      loyaltyDiscount: bookings.loyaltyDiscount,
      cyclePosition: bookings.cyclePosition,
      settlementStatus: bookings.settlementStatus,
      paymentStatus: payments.status,
      paymentMethod: payments.method,
      razorpayPaymentId: payments.razorpayPaymentId,
      createdAt: bookings.createdAt,
    })
    .from(bookings)
    .innerJoin(parkingSpaces, eq(bookings.spaceId, parkingSpaces.id))
    .leftJoin(payments, eq(payments.bookingId, bookings.id))
    .where(eq(col, userId))
    .orderBy(desc(bookings.createdAt))
    .limit(100);
  return rows;
}
