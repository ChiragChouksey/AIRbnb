import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { milestoneConfigs } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  cyclePosition: z.number().int().min(1).max(52).optional(),
  voucherBrand: z.string().min(1).max(120).optional(),
  voucherValue: z.number().positive().nullable().optional(),
  expiryDays: z.number().int().min(1).max(3650).nullable().optional(),
  active: z.boolean().optional(),
  demo: z.boolean().optional(),
});

export async function PATCH(request: Request, ctx: Ctx) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();
  const { id } = await ctx.params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid milestone patch" }, { status: 400 });
  const [row] = await getDb()
    .update(milestoneConfigs)
    .set({
      ...(parsed.data.cyclePosition !== undefined ? { cyclePosition: parsed.data.cyclePosition } : {}),
      ...(parsed.data.voucherBrand !== undefined ? { voucherBrand: parsed.data.voucherBrand } : {}),
      ...(parsed.data.voucherValue !== undefined ? { voucherValue: parsed.data.voucherValue === null ? null : String(parsed.data.voucherValue) } : {}),
      ...(parsed.data.expiryDays !== undefined ? { expiryDays: parsed.data.expiryDays } : {}),
      ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
      ...(parsed.data.demo !== undefined ? { demo: parsed.data.demo } : {}),
    })
    .where(eq(milestoneConfigs.id, id))
    .returning();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ milestone: row });
}
