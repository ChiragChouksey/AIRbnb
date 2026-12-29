import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { bookings, settlementEvents, settlements } from "@/db/schema";

export const SETTLEMENT_STATUSES = ["pending", "eligible", "processing", "settled", "failed", "on_hold"] as const;
export type SettlementStatus = (typeof SETTLEMENT_STATUSES)[number];

const TERMINAL: SettlementStatus[] = ["settled", "failed"];

/** Legal transitions — settled/failed are terminal except manual review reopen via admin note. */
const TRANSITIONS: Record<SettlementStatus, SettlementStatus[]> = {
  pending: ["eligible", "on_hold"],
  eligible: ["processing", "on_hold", "settled"],
  processing: ["settled", "failed", "on_hold"],
  on_hold: ["eligible", "processing"],
  settled: [],
  failed: ["eligible"], // retry allowed
};

export function canTransition(from: SettlementStatus, to: SettlementStatus) {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Create 'eligible' settlement rows for completed/confirmed bookings that
 * have an owner allocation but no settlement yet. Idempotent via the
 * unique bookingId constraint — safe to call repeatedly.
 */
export async function generateEligibleSettlements() {
  const db = getDb();
  const rows = await db
    .select({
      bookingId: bookings.id,
      ownerId: bookings.ownerId,
      ownerPayout: bookings.ownerPayout,
    })
    .from(bookings)
    .leftJoin(settlements, eq(settlements.bookingId, bookings.id))
    .where(
      and(
        inArray(bookings.status, ["confirmed", "completed"]),
        sql`${bookings.ownerPayout}::numeric > 0`,
        sql`${settlements.id} is null`
      )
    );

  let created = 0;
  for (const r of rows) {
    const [s] = await db
      .insert(settlements)
      .values({ bookingId: r.bookingId, ownerId: r.ownerId, amount: r.ownerPayout, status: "eligible" })
      .onConflictDoNothing()
      .returning();
    if (s) {
      created++;
      await db.insert(settlementEvents).values({
        settlementId: s.id,
        fromStatus: "none",
        toStatus: "eligible",
        note: "Auto-generated from confirmed/completed booking",
      });
      await db.update(bookings).set({ settlementStatus: "eligible", updatedAt: new Date() }).where(eq(bookings.id, r.bookingId));
    }
  }
  return { scanned: rows.length, created };
}

/** Transition a settlement with audit history. Returns updated row or throws. */
export async function transitionSettlement(opts: {
  settlementId: string;
  to: SettlementStatus;
  actorId: string;
  reference?: string;
  notes?: string;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [s] = await tx.select().from(settlements).where(eq(settlements.id, opts.settlementId)).for("update").limit(1);
    if (!s) throw new Error("NOT_FOUND");
    if (s.status === opts.to) return s; // idempotent
    if (!canTransition(s.status as SettlementStatus, opts.to)) {
      throw new Error(`BAD_TRANSITION:${s.status}->${opts.to}`);
    }
    const [updated] = await tx
      .update(settlements)
      .set({
        status: opts.to,
        reference: opts.reference ?? s.reference,
        notes: opts.notes ?? s.notes,
        settledAt: opts.to === "settled" ? new Date() : s.settledAt,
        updatedAt: new Date(),
      })
      .where(eq(settlements.id, s.id))
      .returning();
    await tx.insert(settlementEvents).values({
      settlementId: s.id,
      fromStatus: s.status,
      toStatus: opts.to,
      actorId: opts.actorId,
      note: opts.notes ?? null,
    });
    await tx.update(bookings).set({ settlementStatus: opts.to, updatedAt: new Date() }).where(eq(bookings.id, s.bookingId));
    return updated;
  });
}

export { TERMINAL };
