import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { profiles } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";

/**
 * Onboarding + account-mode switching.
 *
 * POST { mode: "driver" | "owner" }:
 *  - marks onboarding complete (first call records the choice)
 *  - sets profiles.active_mode — the experience the user is currently in
 *  - choosing "owner" upgrades a driver account to the owner role
 *    (spec: one account, both experiences — never a second signup).
 *
 * The admin role can never be self-assigned or changed here: only an
 * existing admin may grant it via /api/admin/users/[id].
 */

export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  return NextResponse.json({
    onboarded: user.onboarded,
    activeMode: user.activeMode,
    role: user.role,
  });
}

const schema = z.object({ mode: z.enum(["driver", "owner"]) });

export async function POST(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
  const { mode } = parsed.data;

  const db = getDb();
  const [profile] = await db
    .select({ role: profiles.role, onboardingChoice: profiles.onboardingChoice })
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .limit(1);

  const currentRole = profile?.role ?? "driver";
  // Owner experience requires the owner capability. Upgrading driver→owner
  // is the sanctioned self-service path; admin is never touched here.
  const role = mode === "owner" && currentRole === "driver" ? "owner" : currentRole;

  await db
    .insert(profiles)
    .values({
      userId: user.id,
      role,
      activeMode: mode,
      onboardingCompleted: true,
      onboardingChoice: profile?.onboardingChoice ?? mode,
    })
    .onConflictDoUpdate({
      target: profiles.userId,
      set: {
        role,
        activeMode: mode,
        onboardingCompleted: true,
        onboardingChoice: profile?.onboardingChoice ?? mode,
      },
    });

  return NextResponse.json({ ok: true, role, activeMode: mode });
}
