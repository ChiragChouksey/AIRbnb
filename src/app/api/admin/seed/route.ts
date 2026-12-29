import { NextResponse } from "next/server";
import { dbEnabled, getDb } from "@/db";
import { eq } from "drizzle-orm";
import { parkingSpaces, profiles, user as userTable } from "@/db/schema";
import { SEED_SPACES } from "@/lib/data";
import { toParkingSpace } from "@/lib/server/listings";

/**
 * Dev seeding — inserts the demo catalogue under a demo owner account.
 * Requires SEED_SECRET header; disabled entirely without it.
 * Usage: curl -X POST /api/admin/seed -H "x-seed-secret: $SEED_SECRET"
 */
export async function POST(request: Request) {
  const secret = process.env.SEED_SECRET;
  if (!secret || request.headers.get("x-seed-secret") !== secret) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });

  const db = getDb();
  // demo owner account (auth user id "seed-owner" — create via sign-up if needed)
  let [owner] = await db.select().from(userTable).where(eq(userTable.email, "owner@sparebay.demo")).limit(1);
  if (!owner) {
    const id = `seed-owner-${Date.now().toString(36)}`;
    await db.insert(userTable).values({ id, name: "Demo Owner", email: "owner@sparebay.demo", emailVerified: true }).onConflictDoNothing();
    [owner] = await db.select().from(userTable).where(eq(userTable.id, id)).limit(1);
  }
  await db.insert(profiles).values({ userId: owner.id, role: "owner", fullName: "Demo Owner" }).onConflictDoNothing();

  let inserted = 0;
  for (const s of SEED_SPACES) {
    const exists = await db.select({ id: parkingSpaces.id }).from(parkingSpaces).where(eq(parkingSpaces.bayIndex, s.bayIndex ?? -999)).limit(1);
    if (exists.length > 0) continue;
    const [row] = await db.insert(parkingSpaces).values({
      ownerId: owner.id,
      title: s.title,
      description: s.description,
      type: s.type,
      vehicleTypes: s.vehicle,
      pricePerHour: String(s.pricePerHour),
      pricePerDay: s.pricePerDay === null ? null : String(s.pricePerDay),
      address: s.address,
      area: s.area,
      city: s.city,
      distanceKm: String(s.distanceKm),
      amenities: s.amenities,
      rating: String(s.rating),
      reviewCount: s.reviewCount,
      available: s.available,
      bayIndex: s.bayIndex ?? null,
      photos: s.photos ?? [],
      spotSize: s.spotSize ?? "standard",
      openTime: s.openTime ?? null,
      closeTime: s.closeTime ?? null,
      availableDays: s.availableDays ?? [],
    }).returning();
    void toParkingSpace(row);
    inserted++;
  }
  return NextResponse.json({ ok: true, ownerId: owner.id, inserted });
}
