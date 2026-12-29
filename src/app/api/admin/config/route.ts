import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { milestoneConfigs } from "@/db/schema";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";
import { getPlatformConfig, updatePlatformConfig } from "@/lib/server/config";

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) return { error: unauthorized() };
  if (user.role !== "admin") return { error: forbidden() };
  return { user };
}

export async function GET() {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const [config, milestones] = await Promise.all([getPlatformConfig(), getDb().select().from(milestoneConfigs)]);
  return NextResponse.json({ config, milestones });
}

const patchSchema = z.object({
  cycleLength: z.number().int().min(2).max(52).optional(),
  discountSchedule: z.record(z.string(), z.number().min(0).max(0.9)).optional(),
  markupRate: z.number().min(0).max(1).optional(),
  enabled: z.boolean().optional(),
  vouchersEnabled: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid config" }, { status: 400 });
  await updatePlatformConfig(parsed.data);
  return NextResponse.json({ ok: true });
}
