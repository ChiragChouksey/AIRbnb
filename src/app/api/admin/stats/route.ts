import { NextResponse } from "next/server";
import { and, count, gte, lte, sql } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookings, giftVouchers, parkingSpaces, payments, platformCommissions, profiles, user as userTable } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

/** GET /api/admin/stats — platform-wide aggregates for the admin dashboard. */
export async function GET(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const db = getDb();
  const [usersByRole] = await db
    .select({
      drivers: sql<number>`count(*) filter (where ${profiles.role} = 'driver')::int`,
      owners: sql<number>`count(*) filter (where ${profiles.role} = 'owner')::int`,
      admins: sql<number>`count(*) filter (where ${profiles.role} = 'admin')::int`,
      total: count(),
    })
    .from(profiles);
  const [spaceCount] = await db.select({ total: count(), live: sql<number>`count(*) filter (where ${parkingSpaces.status} = 'live')::int` }).from(parkingSpaces);
  const [bookingAgg] = await db
    .select({
      total: count(),
      pending: sql<number>`count(*) filter (where ${bookings.status} = 'pending')::int`,
      confirmed: sql<number>`count(*) filter (where ${bookings.status} = 'confirmed')::int`,
      completed: sql<number>`count(*) filter (where ${bookings.status} = 'completed')::int`,
      cancelled: sql<number>`count(*) filter (where ${bookings.status} = 'cancelled')::int`,
      customerVolume: sql<string>`coalesce(sum(${bookings.customerTotal}) filter (where ${bookings.status} in ('confirmed','completed')),0)`,
      ownerAllocations: sql<string>`coalesce(sum(${bookings.ownerPayout}) filter (where ${bookings.status} in ('confirmed','completed')),0)`,
      platformRevenue: sql<string>`coalesce(sum(${bookings.platformRevenue}) filter (where ${bookings.status} in ('confirmed','completed')),0)`,
      discounts: sql<string>`coalesce(sum(${bookings.loyaltyDiscount}),0)`,
    })
    .from(bookings);
  const [paymentAgg] = await db
    .select({
      total: count(),
      captured: sql<number>`count(*) filter (where ${payments.status} = 'captured')::int`,
      failed: sql<number>`count(*) filter (where ${payments.status} = 'failed')::int`,
      volume: sql<string>`coalesce(sum(${payments.amount}) filter (where ${payments.status} = 'captured'),0)`,
    })
    .from(payments);
  const [commissionAgg] = await db
    .select({ net: sql<string>`coalesce(sum(${platformCommissions.netRevenue}),0)`, rows: count() })
    .from(platformCommissions);
  const [voucherCount] = await db.select({ total: count(), redeemed: sql<number>`count(*) filter (where ${giftVouchers.status} = 'redeemed')::int` }).from(giftVouchers);
  const [totalUsers] = await db.select({ total: count() }).from(userTable);

  // Optional revenue-by-date-range (?from=YYYY-MM-DD&to=YYYY-MM-DD)
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  let range = null;
  if (from || to) {
    const conds = [];
    if (from) conds.push(gte(bookings.createdAt, new Date(from)));
    if (to) conds.push(lte(bookings.createdAt, new Date(to + "T23:59:59Z")));
    const [r] = await db
      .select({
        bookings: count(),
        collected: sql<string>`coalesce(sum(${bookings.customerTotal}) filter (where ${bookings.status} in ('confirmed','completed')),0)`,
        ownerAllocations: sql<string>`coalesce(sum(${bookings.ownerPayout}) filter (where ${bookings.status} in ('confirmed','completed')),0)`,
        platformRevenue: sql<string>`coalesce(sum(${bookings.platformRevenue}) filter (where ${bookings.status} in ('confirmed','completed')),0)`,
        discounts: sql<string>`coalesce(sum(${bookings.loyaltyDiscount}),0)`,
      })
      .from(bookings)
      .where(conds.length ? and(...conds) : undefined);
    range = r;
  }

  return NextResponse.json({
    users: { ...usersByRole, accounts: totalUsers?.total ?? 0 },
    spaces: spaceCount,
    bookings: bookingAgg,
    payments: paymentAgg,
    commissions: commissionAgg,
    vouchers: voucherCount,
    range,
  });
}
