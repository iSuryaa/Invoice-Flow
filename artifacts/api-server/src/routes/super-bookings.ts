import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { bookingsTable, usersTable, providersTable, servicesTable, disputesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireSuperAdmin, getUser } from "../lib/auth";
import {
  ListSuperBookingsQueryParams,
  GetSuperBookingParams,
  OverrideSuperBookingParams,
  OverrideSuperBookingBody,
} from "@workspace/api-zod";
import { auditLog } from "./super-audit";

const router: IRouter = Router();

async function formatSuperBooking(b: typeof bookingsTable.$inferSelect, includeDispute = false) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, b.userId));
  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, b.providerId));
  const [service] = await db.select().from(servicesTable).where(eq(servicesTable.id, b.serviceId));

  const base = {
    id: b.id, providerId: b.providerId, userId: b.userId, serviceId: b.serviceId,
    resourceId: b.resourceId ?? null,
    userName: user?.name ?? "Unknown", userEmail: user?.email ?? "", userPhone: user?.phone ?? "",
    providerName: provider?.businessName ?? "Unknown",
    serviceName: service?.name ?? "Unknown",
    slotTime: b.slotTime.toISOString(), durationMinutes: b.durationMinutes, status: b.status,
    noShowType: b.noShowType ?? null, platformFee: b.platformFee,
    refundAmount: b.refundAmount ?? null, compensationAmount: b.compensationAmount ?? null,
    createdAt: b.createdAt.toISOString(),
  };

  if (includeDispute) {
    const [dispute] = await db.select().from(disputesTable).where(eq(disputesTable.bookingId, b.id));
    return {
      ...base,
      dispute: dispute ? {
        id: dispute.id, bookingId: dispute.bookingId, userId: dispute.userId,
        userName: user?.name ?? "Unknown",
        providerName: provider?.businessName ?? "Unknown",
        userClaim: dispute.userClaim, status: dispute.status,
        resolution: dispute.resolution ?? null, resolvedBy: dispute.resolvedBy ?? null,
        resolvedAt: dispute.resolvedAt ? dispute.resolvedAt.toISOString() : null,
        createdAt: dispute.createdAt.toISOString(),
      } : undefined,
    };
  }
  return base;
}

router.get("/super/bookings", requireSuperAdmin, async (req, res) => {
  const q = ListSuperBookingsQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }
  const { status, date, providerId, userId, page = 1, limit = 20 } = q.data;

  let bookings = await db.select().from(bookingsTable);
  if (status) bookings = bookings.filter(b => b.status === status);
  if (providerId) bookings = bookings.filter(b => b.providerId === providerId);
  if (userId) bookings = bookings.filter(b => b.userId === userId);
  if (date) {
    const d = new Date(date);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    bookings = bookings.filter(b => new Date(b.slotTime) >= d && new Date(b.slotTime) < next);
  }

  const total = bookings.length;
  const paginated = bookings.slice((page - 1) * limit, page * limit);
  const data = await Promise.all(paginated.map(b => formatSuperBooking(b)));
  res.json({ data, total, page, limit });
});

router.get("/super/bookings/:bookingId", requireSuperAdmin, async (req, res) => {
  const p = GetSuperBookingParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const [b] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, p.data.bookingId));
  if (!b) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await formatSuperBooking(b, true));
});

router.post("/super/bookings/:bookingId/override", requireSuperAdmin, async (req, res) => {
  const p = OverrideSuperBookingParams.safeParse(req.params);
  const b = OverrideSuperBookingBody.safeParse(req.body);
  if (!p.success || !b.success) { res.status(400).json({ error: "Invalid request" }); return; }
  const admin = getUser(req);

  const statusMap = {
    cancel: "cancelled",
    force_refund: "cancelled",
    force_no_refund: "cancelled",
  } as const;
  const newStatus = statusMap[b.data.action];
  const [existing] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, p.data.bookingId));
  if (!existing) { res.status(404).json({ error: "Booking not found" }); return; }

  const updates: Partial<typeof bookingsTable.$inferInsert> = { status: newStatus };
  if (b.data.action === "force_refund") updates.refundAmount = existing.platformFee;
  if (b.data.action === "force_no_refund") updates.refundAmount = 0;
  const [booking] = await db.update(bookingsTable).set(updates).where(eq(bookingsTable.id, p.data.bookingId)).returning();
  await auditLog(admin.id, "OVERRIDE_BOOKING", "booking", p.data.bookingId, `Override booking ${p.data.bookingId} (${b.data.action}): ${b.data.reason}`);
  res.json(await formatSuperBooking(booking, true));
});

export default router;
