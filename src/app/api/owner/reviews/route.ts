import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { parkingSpaces, reviews } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

/** Reviews across all of the owner's listings (owner view). */
export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "owner" && user.role !== "admin") return forbidden();

  const db = getDb();
  const spaces = await db
    .select({ id: parkingSpaces.id, title: parkingSpaces.title, rating: parkingSpaces.rating })
    .from(parkingSpaces)
    .where(user.role === "admin" ? undefined : eq(parkingSpaces.ownerId, user.id));
  const ids = spaces.map((s) => s.id);
  if (ids.length === 0) return NextResponse.json({ reviews: [], spaces: [] });

  const rows = await db
    .select({
      id: reviews.id,
      spaceId: reviews.spaceId,
      authorName: reviews.authorName,
      rating: reviews.rating,
      text: reviews.text,
      hidden: reviews.hidden,
      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .where(inArray(reviews.spaceId, ids))
    .orderBy(desc(reviews.createdAt))
    .limit(200);

  const titleOf = new Map(spaces.map((s) => [s.id, s.title]));
  return NextResponse.json({
    spaces,
    reviews: rows.map((r) => ({ ...r, spaceTitle: titleOf.get(r.spaceId) ?? "" })),
  });
}
