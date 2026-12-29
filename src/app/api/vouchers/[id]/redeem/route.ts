import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { giftVouchers } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";

type Ctx = { params: Promise<{ id: string }> };

/** Mark own voucher redeemed — idempotent, only active vouchers. */
export async function POST(_req: Request, ctx: Ctx) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const [v] = await getDb()
    .update(giftVouchers)
    .set({ status: "redeemed", redeemedAt: new Date() })
    .where(and(eq(giftVouchers.id, id), eq(giftVouchers.userId, user.id), eq(giftVouchers.status, "active")))
    .returning();
  if (!v) return NextResponse.json({ error: "Voucher not found or already used" }, { status: 404 });
  return NextResponse.json({ voucher: v });
}
