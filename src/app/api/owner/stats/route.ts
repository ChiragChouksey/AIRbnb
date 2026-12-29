import { NextResponse } from "next/server";
import { and, eq, gte, sql } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookings, platformCommissions } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";
import { ownerSpaces } from "@/lib/server/listings";

export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "owner" && user.role !== "admin") return forbidden();

  const db = getDb();
  const spaces = await ownerSpaces(user.id);
  const spaceIds = spaces.map((s) => s.id);

  const rows = spaceIds.length
    ? await db
        .select({
          id: bookings.id,
          spaceId: bookings.spaceId,
          ownerId: bookings.ownerId,
          loyaltyDiscount: bookings.loyaltyDiscount,
          cyclePosition: bookings.cyclePosition,
          status: bookings.status,
          customerTotal: bookings.customerTotal,
          ownerPayout: bookings.ownerPayout,
          startTime: bookings.startTime,
          endTime: bookings.endTime,
          createdAt: bookings.createdAt,
        })
        .from(bookings)
        .where(and(eq(bookings.ownerId, user.id)))
        .orderBy(sql`${bookings.createdAt} desc`)
        .limit(200)
    : [];

  const [agg] = await db
    .select({
      totalBookings: sql<number>`count(*)`,
      completed: sql<number>`count(*) filter (where ${bookings.status} = 'completed')`,
      confirmed: sql<number>`count(*) filter (where ${bookings.status} = 'confirmed')`,
      revenue: sql<string>`coalesce(sum(${bookings.ownerPayout}) filter (where ${bookings.status} in ('confirmed','completed')),0)`,
    })
    .from(bookings)
    .where(eq(bookings.ownerId, user.id));

  // 14-day earnings series (completed+confirmed payouts by day)
  const since = new Date(Date.now() - 14 * 864e5);
  const daily = await db
    .select({
      day: sql<string>`to_char(${bookings.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`,
      total: sql<string>`coalesce(sum(${bookings.ownerPayout}),0)`,
    })
    .from(bookings)
    .where(and(eq(bookings.ownerId, user.id), gte(bookings.createdAt, since), sql`${bookings.status} in ('confirmed','completed')`))
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const commissions = await db
    .select()
    .from(platformCommissions)
    .innerJoin(bookings, eq(platformCommissions.bookingId, bookings.id))
    .where(eq(bookings.ownerId, user.id))
    .limit(100);

  return NextResponse.json({
    spaces,
    bookings: rows,
    stats: {
      totalBookings: Number(agg?.totalBookings ?? 0),
      completed: Number(agg?.completed ?? 0),
      pending: Number(agg?.confirmed ?? 0),
      revenue: Number(agg?.revenue ?? 0),
    },
    daily: daily.map((d) => ({ day: d.day, total: Number(d.total) })),
    commissions: commissions.map((c) => c.platform_commissions),
  });
}
