import { db } from "@workspace/db";
import { bookingsTable, usersTable } from "@workspace/db";
import { eq, and, gte } from "drizzle-orm";

/**
 * Evaluates whether a user's no-show history warrants flagging or suspension,
 * and updates their status accordingly.
 *
 * Rules:
 *   2+ no-shows in last 30 days → status = "flagged"
 *   3+ no-shows in last 60 days → status = "suspended"
 *
 * Suspension takes precedence over flagging.
 */
export async function evaluateStrikes(userId: number): Promise<"active" | "flagged" | "suspended"> {
  const now = new Date();

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sixtyDaysAgo  = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

  const noShowsLast60 = await db
    .select()
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.userId, userId),
        eq(bookingsTable.status, "no_show"),
        gte(bookingsTable.slotTime, sixtyDaysAgo),
      ),
    );

  const noShowsLast30 = noShowsLast60.filter(b => b.slotTime >= thirtyDaysAgo);

  let newStatus: "active" | "flagged" | "suspended" = "active";

  if (noShowsLast60.length >= 3) {
    newStatus = "suspended";
  } else if (noShowsLast30.length >= 2) {
    newStatus = "flagged";
  }

  if (newStatus !== "active") {
    await db
      .update(usersTable)
      .set({ status: newStatus })
      .where(eq(usersTable.id, userId));
  }

  return newStatus;
}
