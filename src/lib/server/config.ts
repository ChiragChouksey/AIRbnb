import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { loyaltyConfigs, milestoneConfigs } from "@/db/schema";

export interface PlatformConfig {
  cycleLength: number;
  discountSchedule: Record<string, number>;
  markupRate: number;
  enabled: boolean;
  vouchersEnabled: boolean;
}

export interface MilestoneConfig {
  key: string;
  cyclePosition: number;
  voucherBrand: string;
  voucherValue: number | null;
  expiryDays: number | null;
  demo: boolean;
  active: boolean;
  sortOrder: number;
}

/** Singleton loyalty/platform config row (seeded by migration). */
export async function getPlatformConfig(): Promise<PlatformConfig> {
  const db = getDb();
  const [row] = await db.select().from(loyaltyConfigs).where(eq(loyaltyConfigs.id, 1)).limit(1);
  if (!row) {
    return { cycleLength: 10, discountSchedule: { "4": 0.25, "5": 0.25, "9": 0.5, "10": 0.5 }, markupRate: 0.25, enabled: true, vouchersEnabled: true };
  }
  return {
    cycleLength: row.cycleLength,
    discountSchedule: row.discountSchedule,
    markupRate: Number(row.markupRate),
    enabled: row.enabled,
    vouchersEnabled: row.vouchersEnabled,
  };
}

export async function getMilestoneConfigs(): Promise<MilestoneConfig[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(milestoneConfigs)
    .where(eq(milestoneConfigs.active, true))
    .orderBy(milestoneConfigs.sortOrder);
  return rows.map((r) => ({
    key: r.key,
    cyclePosition: r.cyclePosition,
    voucherBrand: r.voucherBrand,
    voucherValue: r.voucherValue === null ? null : Number(r.voucherValue),
    expiryDays: r.expiryDays,
    demo: r.demo,
    active: r.active,
    sortOrder: r.sortOrder,
  }));
}

export async function updatePlatformConfig(patch: Partial<PlatformConfig>) {
  const db = getDb();
  await db
    .update(loyaltyConfigs)
    .set({
      ...(patch.cycleLength !== undefined ? { cycleLength: patch.cycleLength } : {}),
      ...(patch.discountSchedule !== undefined ? { discountSchedule: patch.discountSchedule } : {}),
      ...(patch.markupRate !== undefined ? { markupRate: String(patch.markupRate) } : {}),
      ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
      ...(patch.vouchersEnabled !== undefined ? { vouchersEnabled: patch.vouchersEnabled } : {}),
      updatedAt: new Date(),
    })
    .where(eq(loyaltyConfigs.id, 1));
}
