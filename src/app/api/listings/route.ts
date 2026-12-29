import { NextResponse } from "next/server";
import { z } from "zod";
import { dbEnabled } from "@/db";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";
import { createSpace, listSpaces } from "@/lib/server/listings";

export async function GET(request: Request) {
  if (!dbEnabled) return NextResponse.json({ spaces: [], db: false });
  const url = new URL(request.url);
  const spaces = await listSpaces({
    q: url.searchParams.get("q") ?? undefined,
    city: url.searchParams.get("city") ?? undefined,
    maxPrice: url.searchParams.get("maxPrice") ? Number(url.searchParams.get("maxPrice")) : undefined,
    vehicle: url.searchParams.get("vehicle") ?? undefined,
  });
  return NextResponse.json({ spaces, db: dbEnabled });
}

const createSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(1000).default(""),
  type: z.enum(["garage", "driveway", "lot", "street", "basement", "rooftop"]),
  vehicleTypes: z.array(z.enum(["car", "two-wheeler", "ev", "accessible"])).min(1),
  pricePerHour: z.number().positive().max(100000),
  pricePerDay: z.number().positive().max(1000000).nullable().optional(),
  address: z.string().min(3).max(300),
  area: z.string().min(1).max(120),
  city: z.string().max(120).default(""),
  distanceKm: z.number().min(0).max(500).default(0),
  amenities: z.array(z.string()).max(20).default([]),
  photos: z.array(z.string().url()).max(10).default([]),
  spotSize: z.enum(["compact", "standard", "large"]).default("standard"),
  openTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  availableDays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
});

export async function POST(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "owner" && user.role !== "admin") return forbidden();

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid listing data", issues: parsed.error.issues }, { status: 400 });
  }
  const space = await createSpace(user.id, {
    ...parsed.data,
    vehicleTypes: parsed.data.vehicleTypes,
    pricePerHour: String(parsed.data.pricePerHour),
    pricePerDay: parsed.data.pricePerDay == null ? null : String(parsed.data.pricePerDay),
    distanceKm: String(parsed.data.distanceKm),
  });
  return NextResponse.json({ space }, { status: 201 });
}
