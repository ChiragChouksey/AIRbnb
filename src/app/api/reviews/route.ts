import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { bookings, parkingSpaces, reviews } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";

const schema = z.object({
  spaceId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(4).max(1000),
});

/** POST /api/reviews — only customers with a completed booking may review. */
export async function POST(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid review" }, { status: 400 });

  const db = getDb();
  // Must have actually used this space
  const [used] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(eq(bookings.spaceId, parsed.data.spaceId), eq(bookings.customerId, user.id), eq(bookings.status, "completed")))
    .limit(1);
  if (!used) return NextResponse.json({ error: "You can review a space after a completed booking." }, { status: 403 });

  // One review per user per space
  const [existing] = await db
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(eq(reviews.spaceId, parsed.data.spaceId), eq(reviews.userId, user.id)))
    .limit(1);
  if (existing) return NextResponse.json({ error: "You already reviewed this space." }, { status: 409 });

  const [row] = await db
    .insert(reviews)
    .values({ spaceId: parsed.data.spaceId, userId: user.id, authorName: user.name, rating: parsed.data.rating, text: parsed.data.text })
    .returning();

  // Recompute listing rating atomically-ish
  const [agg] = await db
    .select({ avg: sql<string>`coalesce(avg(${reviews.rating}),0)`, count: sql<number>`count(*)::int` })
    .from(reviews)
    .where(and(eq(reviews.spaceId, parsed.data.spaceId), eq(reviews.hidden, false)));
  await db
    .update(parkingSpaces)
    .set({ rating: Number(agg.avg).toFixed(2), reviewCount: agg.count, updatedAt: new Date() })
    .where(eq(parkingSpaces.id, parsed.data.spaceId));

  return NextResponse.json({ review: row }, { status: 201 });
}
