import { db } from "@workspace/db";
import { bookingsTable, slotBlocksTable, usersTable } from "@workspace/db";
import { eq, and, ne } from "drizzle-orm";

export interface ConflictBooking {
  bookingId: number;
  userName: string;
  slotTime: string;
  durationMinutes: number;
}

function hhmm(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function hhmmToMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Finds schedule conflicts for a resource in the extension window
 * (windowStart, windowEnd). Excludes the booking being modified.
 *
 * Checks:
 *  1. Other active bookings on the same resource that overlap the window.
 *  2. Slot blocks on the same date/resource that overlap the window.
 */
export async function findConflicts(
  providerId: number,
  resourceId: number | null,
  windowStart: Date,
  windowEnd: Date,
  excludeBookingId: number,
): Promise<ConflictBooking[]> {
  const conflicts: ConflictBooking[] = [];

  // ── 1. Booking conflicts ────────────────────────────────────────────────────
  const allBookings = await db
    .select()
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.providerId, providerId),
        ne(bookingsTable.id, excludeBookingId),
      ),
    );

  const activeBookings = allBookings.filter(
    b => b.status !== "cancelled" && b.status !== "no_show",
  );

  // When resourceId is set, only check bookings on the same resource.
  // When null (no specific resource), check all bookings for the provider.
  const relevantBookings = resourceId
    ? activeBookings.filter(b => b.resourceId === resourceId)
    : activeBookings;

  const userIds = [...new Set(relevantBookings.map(b => b.userId))];
  const users = userIds.length
    ? await db.select().from(usersTable).where(eq(usersTable.id, userIds[0]))
    : [];

  // Build a userId→name map
  const userMap = new Map<number, string>();
  for (const u of users) userMap.set(u.id, u.name);

  // Also fetch remaining users if needed (simplified: fetch individually for small counts)
  for (const b of relevantBookings) {
    const bStart = b.slotTime;
    const bEnd = new Date(bStart.getTime() + b.durationMinutes * 60 * 1000);

    // Overlap: bStart < windowEnd AND bEnd > windowStart
    if (bStart < windowEnd && bEnd > windowStart) {
      let userName = userMap.get(b.userId) ?? "";
      if (!userName) {
        const [u] = await db.select().from(usersTable).where(eq(usersTable.id, b.userId));
        userName = u?.name ?? "Unknown";
        userMap.set(b.userId, userName);
      }
      conflicts.push({
        bookingId: b.id,
        userName,
        slotTime: b.slotTime.toISOString(),
        durationMinutes: b.durationMinutes,
      });
    }
  }

  // ── 2. Slot-block conflicts ─────────────────────────────────────────────────
  const windowDate = windowStart.toISOString().split("T")[0];
  const blocks = await db
    .select()
    .from(slotBlocksTable)
    .where(
      and(
        eq(slotBlocksTable.providerId, providerId),
        eq(slotBlocksTable.date, windowDate),
      ),
    );

  const winStartMin = hhmm(windowStart);
  const winEndMin   = hhmm(windowEnd);

  for (const bl of blocks) {
    if (resourceId && bl.resourceId && bl.resourceId !== resourceId) continue;

    if (bl.isFullDay === 1) {
      conflicts.push({
        bookingId: -bl.id,
        userName: `Blocked all day (${bl.reason ?? "manual"})`,
        slotTime: windowStart.toISOString(),
        durationMinutes: 0,
      });
      continue;
    }

    if (!bl.startTime || !bl.endTime) continue;
    const blStart = hhmmToMin(bl.startTime);
    const blEnd   = hhmmToMin(bl.endTime);

    if (blStart < winEndMin && blEnd > winStartMin) {
      conflicts.push({
        bookingId: -bl.id,
        userName: `Blocked slot (${bl.reason ?? "manual"})`,
        slotTime: windowStart.toISOString(),
        durationMinutes: blEnd - blStart,
      });
    }
  }

  return conflicts;
}
