import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { parkingSpaces, reviews } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

const schema = z.object({ hidden: z.boolean() });

/** PATCH /api/admin/reviews/[id] — admin moderation: hide/unhide a review. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid moderation action" }, { status: 400 });

  const db = getDb();
  const [existing] = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [row] = await db
    .update(reviews)
    .set({ hidden: parsed.data.hidden, updatedAt: new Date() })
    .where(eq(reviews.id, id))
    .returning();

  // Recompute public rating excluding hidden reviews
  const [agg] = await db
    .select({ avg: sql<string>`coalesce(avg(${reviews.rating}),0)`, count: sql<number>`count(*)::int` })
    .from(reviews)
    .where(and(eq(reviews.spaceId, existing.spaceId), eq(reviews.hidden, false)));
  await db
    .update(parkingSpaces)
    .set({ rating: Number(agg.avg).toFixed(2), reviewCount: agg.count, updatedAt: new Date() })
    .where(eq(parkingSpaces.id, existing.spaceId));

  return NextResponse.json({ review: row });
}
