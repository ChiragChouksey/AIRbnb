import { NextResponse } from "next/server";
import { dbEnabled } from "@/db";
import { getSessionUser, unauthorized } from "@/lib/server/session";
import { getCustomerRewards } from "@/lib/server/rewards";

export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const rewards = await getCustomerRewards(user.id);
  return NextResponse.json(rewards);
}
