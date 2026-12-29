import { NextResponse } from "next/server";
import { dbEnabled } from "@/db";
import { getPlatformConfig, getMilestoneConfigs } from "@/lib/server/config";

/** Public platform/rewards config — safe fields only (no secrets). */
export async function GET() {
  if (!dbEnabled) {
    return NextResponse.json({ enabled: false, reason: "database_not_configured" });
  }
  try {
    const [config, milestones] = await Promise.all([getPlatformConfig(), getMilestoneConfigs()]);
    return NextResponse.json({
      enabled: true,
      cycleLength: config.cycleLength,
      discountSchedule: config.discountSchedule,
      markupRate: config.markupRate,
      loyaltyEnabled: config.enabled,
      vouchersEnabled: config.vouchersEnabled,
      milestones: milestones.map((m) => ({
        key: m.key,
        cyclePosition: m.cyclePosition,
        label: `${m.key}% of cycle`,
        voucher: {
          brand: m.voucherBrand,
          value: m.voucherValue,
          currency: "INR",
          expiryDays: m.expiryDays ?? 90,
          demo: m.demo,
        },
      })),
    });
  } catch (e) {
    console.error("[api/config]", e);
    return NextResponse.json({ enabled: false, reason: "error" }, { status: 500 });
  }
}
