import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { parkingSpaces, reviews } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  text: z.string().trim().min(4).max(1000).optional(),
});

async function recomputeRating(spaceId: string) {
  const db = getDb();
  const [agg] = await db
    .select({ avg: sql<string>`coalesce(avg(${reviews.rating}),0)`, count: sql<number>`count(*)::int` })
    .from(reviews)
    .where(and(eq(reviews.spaceId, spaceId), eq(reviews.hidden, false)));
  await db
    .update(parkingSpaces)
    .set({ rating: Number(agg.avg).toFixed(2), reviewCount: agg.count, updatedAt: new Date() })
    .where(eq(parkingSpaces.id, spaceId));
}

/** PATCH /api/reviews/[id] — author may edit their own review. */
export async function PATCH(request: Request, ctx: Ctx) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (parsed.data.rating === undefined && parsed.data.text === undefined)) {
    return NextResponse.json({ error: "Nothing valid to update" }, { status: 400 });
  }

  const db = getDb();
  const [existing] = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return forbidden();

  const [row] = await db
    .update(reviews)
    .set({
      rating: parsed.data.rating ?? existing.rating,
      text: parsed.data.text ?? existing.text,
      updatedAt: new Date(),
    })
    .where(eq(reviews.id, id))
    .returning();
  await recomputeRating(existing.spaceId);
  return NextResponse.json({ review: row });
}

/** DELETE /api/reviews/[id] — author may delete their own review. */
export async function DELETE(_req: Request, ctx: Ctx) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const db = getDb();
  const [existing] = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return forbidden();

  await db.delete(reviews).where(eq(reviews.id, id));
  await recomputeRating(existing.spaceId);
  return NextResponse.json({ ok: true });
}

