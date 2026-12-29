import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { dbEnabled, getDb } from "@/db";
import { profiles, user as userTable } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/server/session";

export async function GET() {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const db = getDb();
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);
  const [u] = await db.select({ emailVerified: userTable.emailVerified, createdAt: userTable.createdAt }).from(userTable).where(eq(userTable.id, user.id)).limit(1);
  return NextResponse.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    activeMode: user.activeMode,
    onboarded: user.onboarded,
    fullName: profile?.fullName ?? null,
    phone: profile?.phone ?? null,
    memberSince: profile?.createdAt ?? u?.createdAt ?? null,
    emailVerified: u?.emailVerified ?? false,
  });
}

const patchSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(20).optional(),
});

export async function PATCH(request: Request) {
  if (!dbEnabled) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid profile data" }, { status: 400 });

  const db = getDb();
  const values: { fullName?: string; phone?: string | null } = {};
  if (parsed.data.fullName !== undefined) values.fullName = parsed.data.fullName;
  if (parsed.data.phone !== undefined) values.phone = parsed.data.phone || null;
  if (Object.keys(values).length === 0) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  await db
    .insert(profiles)
    .values({ userId: user.id, role: user.role, ...values })
    .onConflictDoUpdate({ target: profiles.userId, set: values });
  return NextResponse.json({ ok: true });
}
