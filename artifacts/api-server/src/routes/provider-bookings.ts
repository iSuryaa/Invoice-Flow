import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { bookingsTable, usersTable, servicesTable, transactionsTable, providersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireProvider, getUser } from "../lib/auth";
import {
  ListProviderBookingsQueryParams,
  GetProviderBookingParams,
  MarkBookingArrivedParams,
  MarkBookingNoShowParams,
  MarkBookingNoShowBody,
} from "@workspace/api-zod";
import { calculateRefund } from "../utils/refund";
import { evaluateStrikes } from "../utils/strikes";

const router: IRouter = Router();

async function formatBooking(b: typeof bookingsTable.$inferSelect) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, b.userId));
  const [service] = await db.select().from(servicesTable).where(eq(servicesTable.id, b.serviceId));
  return {
    id: b.id,
    providerId: b.providerId,
    userId: b.userId,
    serviceId: b.serviceId,
    resourceId: b.resourceId ?? null,
    userName: user?.name ?? "Unknown",
    userPhone: user?.phone ?? "",
    serviceName: service?.name ?? "Unknown",
    slotTime: b.slotTime.toISOString(),
    durationMinutes: b.durationMinutes,
    status: b.status,
    noShowType: b.noShowType ?? null,
    platformFee: b.platformFee,
    refundAmount: b.refundAmount ?? null,
    compensationAmount: b.compensationAmount ?? null,
    cancelledAt: b.cancelledAt ? b.cancelledAt.toISOString() : null,
    createdAt: b.createdAt.toISOString(),
  };
}

router.get("/provider/bookings", requireProvider, async (req, res) => {
  const u = getUser(req);
  const q = ListProviderBookingsQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }

  let bookings = await db.select().from(bookingsTable).where(eq(bookingsTable.providerId, u.providerId!));

  if (q.data.status) {
    bookings = bookings.filter(b => b.status === q.data.status);
  }
  if (q.data.date) {
    const d = new Date(q.data.date);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    bookings = bookings.filter(b => new Date(b.slotTime) >= d && new Date(b.slotTime) < next);
  }

  const result = await Promise.all(bookings.map(formatBooking));

  if (q.data.search) {
    const s = q.data.search.toLowerCase();
    const filtered = result.filter(b => b.userName.toLowerCase().includes(s) || b.serviceName.toLowerCase().includes(s));
    res.json(filtered);
    return;
  }

  res.json(result);
});

router.get("/provider/bookings/:bookingId", requireProvider, async (req, res) => {
  const p = GetProviderBookingParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const [b] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, p.data.bookingId));
  if (!b) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await formatBooking(b));
});

router.post("/provider/bookings/:bookingId/cancel", requireProvider, async (req, res) => {
  const p = GetProviderBookingParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }

  const [original] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, p.data.bookingId));
  if (!original) { res.status(404).json({ error: "Not found" }); return; }

  if (original.status !== "upcoming") {
    res.status(400).json({ error: "Only upcoming bookings can be cancelled" });
    return;
  }

  const cancelledAt = new Date();
  const refundAmount = calculateRefund(original.slotTime, cancelledAt, original.platformFee);

  await db.transaction(async (tx) => {
    await tx.update(bookingsTable).set({
      status: "cancelled",
      refundAmount,
      cancelledAt,
    }).where(eq(bookingsTable.id, p.data.bookingId));

    if (refundAmount > 0) {
      await tx.insert(transactionsTable).values({
        bookingId: original.id,
        userId: original.userId,
        providerId: original.providerId,
        type: "refund",
        amount: refundAmount,
        status: "completed",
      });
    } else {
      await tx.insert(transactionsTable).values({
        bookingId: original.id,
        userId: original.userId,
        providerId: original.providerId,
        type: "platform_fee",
        amount: original.platformFee,
        status: "completed",
      });
    }
  });

  const [updated] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, p.data.bookingId));
  res.json(await formatBooking(updated));
});

router.post("/provider/bookings/:bookingId/arrive", requireProvider, async (req, res) => {
  const p = MarkBookingArrivedParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const [b] = await db.update(bookingsTable).set({ status: "completed" }).where(eq(bookingsTable.id, p.data.bookingId)).returning();
  res.json(await formatBooking(b));
});

router.post("/provider/bookings/:bookingId/noshow", requireProvider, async (req, res) => {
  const p = MarkBookingNoShowParams.safeParse(req.params);
  const body = MarkBookingNoShowBody.safeParse(req.body);
  if (!p.success || !body.success) { res.status(400).json({ error: "Invalid request" }); return; }

  const [original] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, p.data.bookingId));
  if (!original) { res.status(404).json({ error: "Not found" }); return; }

  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, original.providerId));
  const compensationSplit = provider?.noShowCompensationSplit ?? 0.5;
  const compensationAmount = original.platformFee * compensationSplit;
  const retainedAmount = original.platformFee - compensationAmount;

  let updatedBooking: typeof bookingsTable.$inferSelect;

  await db.transaction(async (tx) => {
    const [b] = await tx.update(bookingsTable).set({
      status: "no_show",
      noShowType: body.data.type,
      compensationAmount,
    }).where(eq(bookingsTable.id, p.data.bookingId)).returning();
    updatedBooking = b;

    const [currentUser] = await tx.select().from(usersTable).where(eq(usersTable.id, original.userId));
    const newNoShowCount = (currentUser?.noShowCount ?? 0) + 1;
    const newStrikeCount = (currentUser?.strikeCount ?? 0) + 1;

    await tx.update(usersTable).set({
      noShowCount: newNoShowCount,
      strikeCount: newStrikeCount,
    }).where(eq(usersTable.id, original.userId));

    await tx.insert(transactionsTable).values({
      bookingId: original.id,
      userId: original.userId,
      providerId: original.providerId,
      type: "compensation",
      amount: compensationAmount,
      status: "pending",
    });

    if (retainedAmount > 0) {
      await tx.insert(transactionsTable).values({
        bookingId: original.id,
        userId: original.userId,
        providerId: original.providerId,
        type: "platform_fee",
        amount: retainedAmount,
        status: "completed",
      });
    }

    const [currentProvider] = await tx.select().from(providersTable).where(eq(providersTable.id, original.providerId));
    await tx.update(providersTable).set({
      compensationBalance: (currentProvider?.compensationBalance ?? 0) + compensationAmount,
    }).where(eq(providersTable.id, original.providerId));
  });

  await evaluateStrikes(original.userId);

  res.json(await formatBooking(updatedBooking!));
});

router.get("/provider/noshow-report", requireProvider, async (req, res) => {
  const u = getUser(req);
  const bookings = await db.select().from(bookingsTable).where(
    and(eq(bookingsTable.providerId, u.providerId!), eq(bookingsTable.status, "no_show"))
  );
  const entries = await Promise.all(bookings.map(formatBooking));
  const totalCompensation = entries.reduce((sum, b) => sum + (b.compensationAmount ?? 0), 0);
  res.json({ totalNoShows: bookings.length, totalCompensationEarned: totalCompensation, entries });
});

export default router;
