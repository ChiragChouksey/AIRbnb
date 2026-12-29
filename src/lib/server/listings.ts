import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { parkingSpaces, reviews, user as userTable } from "@/db/schema";
import type { ParkingSpace } from "@/lib/types";

/** Map a DB row to the client-facing ParkingSpace shape. */
export function toParkingSpace(row: typeof parkingSpaces.$inferSelect): ParkingSpace {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.type,
    vehicle: row.vehicleTypes as ParkingSpace["vehicle"],
    pricePerHour: Number(row.pricePerHour),
    pricePerDay: row.pricePerDay === null ? null : Number(row.pricePerDay),
    address: row.address,
    area: row.area,
    city: row.city,
    distanceKm: Number(row.distanceKm),
    amenities: row.amenities,
    rating: Number(row.rating),
    reviewCount: row.reviewCount,
    available: row.available && row.status === "live",
    bayIndex: row.bayIndex ?? undefined,
    photos: row.photos,
    spotSize: row.spotSize,
    availableDays: row.availableDays,
    openTime: row.openTime ?? undefined,
    closeTime: row.closeTime ?? undefined,
    ownerId: row.ownerId,
  };
}

export async function listSpaces(opts?: {
  q?: string;
  city?: string;
  maxPrice?: number;
  vehicle?: string;
}) {
  const db = getDb();
  const conds = [eq(parkingSpaces.status, "live"), eq(parkingSpaces.available, true)];
  if (opts?.q) {
    const like = `%${opts.q}%`;
    conds.push(or(ilike(parkingSpaces.title, like), ilike(parkingSpaces.area, like), ilike(parkingSpaces.address, like))!);
  }
  if (opts?.city) conds.push(eq(parkingSpaces.city, opts.city));
  if (opts?.maxPrice) conds.push(sql`${parkingSpaces.pricePerHour} <= ${opts.maxPrice}`);
  if (opts?.vehicle) {
    conds.push(sql`${parkingSpaces.vehicleTypes}::jsonb ? ${opts.vehicle}`);
  }
  const rows = await db
    .select()
    .from(parkingSpaces)
    .where(and(...conds))
    .orderBy(parkingSpaces.distanceKm)
    .limit(200);
  return rows.map(toParkingSpace);
}

export async function getSpace(id: string) {
  const db = getDb();
  const [row] = await db.select().from(parkingSpaces).where(eq(parkingSpaces.id, id)).limit(1);
  return row ? toParkingSpace(row) : null;
}

export async function spaceReviews(spaceId: string) {
  const db = getDb();
  return db
    .select({
      id: reviews.id,
      author: reviews.authorName,
      rating: reviews.rating,
      text: reviews.text,
      date: reviews.createdAt,
    })
    .from(reviews)
    .where(and(eq(reviews.spaceId, spaceId), eq(reviews.hidden, false)))
    .orderBy(desc(reviews.createdAt))
    .limit(50);
}

export async function createSpace(ownerId: string, input: Partial<typeof parkingSpaces.$inferInsert>) {
  const db = getDb();
  const [row] = await db
    .insert(parkingSpaces)
    .values({ ...input, ownerId, status: "live" } as typeof parkingSpaces.$inferInsert)
    .returning();
  return toParkingSpace(row);
}

export async function updateSpace(id: string, ownerId: string, patch: Partial<typeof parkingSpaces.$inferInsert>) {
  const db = getDb();
  const [row] = await db
    .update(parkingSpaces)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(parkingSpaces.id, id), eq(parkingSpaces.ownerId, ownerId)))
    .returning();
  return row ? toParkingSpace(row) : null;
}

export async function ownerSpaces(ownerId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(parkingSpaces)
    .where(eq(parkingSpaces.ownerId, ownerId))
    .orderBy(desc(parkingSpaces.createdAt));
  return rows.map(toParkingSpace);
}

export async function spaceOwnerContact(spaceId: string) {
  const db = getDb();
  const [row] = await db
    .select({ name: userTable.name, email: userTable.email })
    .from(parkingSpaces)
    .innerJoin(userTable, eq(parkingSpaces.ownerId, userTable.id))
    .where(eq(parkingSpaces.id, spaceId))
    .limit(1);
  return row ?? null;
}
