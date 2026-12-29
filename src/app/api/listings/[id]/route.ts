import { NextResponse } from "next/server";
import { z } from "zod";
import { dbEnabled } from "@/db";
import { getSessionUser, forbidden } from "@/lib/server/session";
import { getSpace, spaceReviews, updateSpace } from "@/lib/server/listings";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { parkingSpaces } from "@/db/schema";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const { id } = await ctx.params;
  const [space, reviewRows] = await Promise.all([getSpace(id), spaceReviews(id)]);
  if (!space) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ space, reviews: reviewRows });
}

const patchSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  description: z.string().max(1000).optional(),
  pricePerHour: z.number().positive().optional(),
  pricePerDay: z.number().positive().nullable().optional(),
  available: z.boolean().optional(),
  status: z.enum(["live", "paused", "draft"]).optional(),
  amenities: z.array(z.string()).max(20).optional(),
  photos: z.array(z.string().url()).max(10).optional(),
  openTime: z.string().nullable().optional(),
  closeTime: z.string().nullable().optional(),
  availableDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
});

export async function PATCH(request: Request, ctx: Ctx) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user || (user.role !== "owner" && user.role !== "admin")) return forbidden();
  const { id } = await ctx.params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid patch" }, { status: 400 });

  const patch: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.pricePerHour !== undefined) patch.pricePerHour = String(parsed.data.pricePerHour);
  if (parsed.data.pricePerDay !== undefined)
    patch.pricePerDay = parsed.data.pricePerDay === null ? null : String(parsed.data.pricePerDay);

  const space = await updateSpace(id, user.role === "admin" ? (await ownerOf(id)) : user.id, patch);
  if (!space) return NextResponse.json({ error: "Not found or not yours" }, { status: 404 });
  return NextResponse.json({ space });
}

async function ownerOf(id: string) {
  const [row] = await getDb().select({ ownerId: parkingSpaces.ownerId }).from(parkingSpaces).where(eq(parkingSpaces.id, id)).limit(1);
  return row?.ownerId ?? "";
}
