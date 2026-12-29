import { NextResponse } from "next/server";
import { z } from "zod";
import { dbEnabled } from "@/db";
import { getSessionUser, unauthorized, forbidden } from "@/lib/server/session";
import { SETTLEMENT_STATUSES, transitionSettlement } from "@/lib/server/settlements";

const schema = z.object({
  status: z.enum(SETTLEMENT_STATUSES),
  reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

/** PATCH /api/admin/settlements/[id] — transition settlement status (admin only). */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid settlement update" }, { status: 400 });

  try {
    const s = await transitionSettlement({
      settlementId: id,
      to: parsed.data.status,
      actorId: user.id,
      reference: parsed.data.reference,
      notes: parsed.data.notes,
    });
    return NextResponse.json({ settlement: s });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Update failed";
    if (msg === "NOT_FOUND") return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (msg.startsWith("BAD_TRANSITION")) {
      return NextResponse.json({ error: `Illegal transition: ${msg.slice(15)}` }, { status: 409 });
    }
    console.error("[admin/settlements PATCH]", e);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
