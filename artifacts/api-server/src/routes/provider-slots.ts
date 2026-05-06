import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { bookingsTable, walkinsTable, slotBlocksTable } from "@workspace/db";
import { eq, and, gte, lt } from "drizzle-orm";
import { requireProvider, getUser } from "../lib/auth";
import {
  GetProviderAvailabilityQueryParams,
  BlockProviderSlotsBody,
  UnblockProviderSlotParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/provider/availability", requireProvider, async (req, res) => {
  const u = getUser(req);
  const q = GetProviderAvailabilityQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }

  const from = new Date(q.data.from);
  const to = new Date(q.data.to);
  const dates: { date: string; totalSlots: number; bookedSlots: number; walkInSlots: number; blockedSlots: number; availableSlots: number }[] = [];

  const cur = new Date(from);
  while (cur <= to) {
    const dateStr = cur.toISOString().split("T")[0]!;
    const next = new Date(cur);
    next.setDate(next.getDate() + 1);

    const dayBookings = await db.select().from(bookingsTable).where(
      and(eq(bookingsTable.providerId, u.providerId!), gte(bookingsTable.slotTime, cur), lt(bookingsTable.slotTime, next))
    );
    const dayWalkins = await db.select().from(walkinsTable).where(
      and(eq(walkinsTable.providerId, u.providerId!), gte(walkinsTable.startTime, cur), lt(walkinsTable.startTime, next))
    );
    const dayBlocks = await db.select().from(slotBlocksTable).where(
      and(eq(slotBlocksTable.providerId, u.providerId!), eq(slotBlocksTable.date, dateStr))
    );

    const totalSlots = 16;
    const bookedSlots = dayBookings.filter(b => b.status !== "cancelled").length;
    const walkInSlots = dayWalkins.filter(w => w.status !== "cancelled").length;
    const blockedSlots = dayBlocks.length;
    const availableSlots = Math.max(0, totalSlots - bookedSlots - walkInSlots - blockedSlots);

    dates.push({ date: dateStr, totalSlots, bookedSlots, walkInSlots, blockedSlots, availableSlots });
    cur.setDate(cur.getDate() + 1);
  }

  res.json({ dates });
});

router.post("/provider/slots/block", requireProvider, async (req, res) => {
  const u = getUser(req);
  const parse = BlockProviderSlotsBody.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "Invalid body" }); return; }
  await db.insert(slotBlocksTable).values({
    providerId: u.providerId!,
    resourceId: parse.data.resourceId ?? null,
    date: parse.data.date,
    startTime: parse.data.startTime ?? null,
    endTime: parse.data.endTime ?? null,
    reason: parse.data.reason ?? null,
    isFullDay: parse.data.isFullDay ? 1 : 0,
  });
  res.json({ success: true });
});

router.delete("/provider/slots/unblock/:blockId", requireProvider, async (req, res) => {
  const p = UnblockProviderSlotParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  await db.delete(slotBlocksTable).where(eq(slotBlocksTable.id, p.data.blockId));
  res.json({ success: true });
});

export default router;
