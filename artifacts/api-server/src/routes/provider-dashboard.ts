import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  bookingsTable, walkinsTable, providersTable,
} from "@workspace/db";
import { eq, and, gte, lt, sql } from "drizzle-orm";
import { requireProvider, getUser } from "../lib/auth";
import {
  GetProviderDashboardResponse,
  GetProviderUpcomingBookingsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/provider/dashboard", requireProvider, async (req, res) => {
  const u = getUser(req);
  const pid = u.providerId!;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dayAfter = new Date(tomorrow);
  dayAfter.setDate(dayAfter.getDate() + 1);

  const allBookings = await db.select().from(bookingsTable).where(eq(bookingsTable.providerId, pid));
  const todayBookings = allBookings.filter(b => {
    const t = new Date(b.slotTime);
    return t >= today && t < tomorrow;
  });
  const tomorrowBookings = allBookings.filter(b => {
    const t = new Date(b.slotTime);
    return t >= tomorrow && t < dayAfter;
  });

  const noShowsToday = todayBookings.filter(b => b.status === "no_show").length;
  const pendingArrivals = todayBookings.filter(b => b.status === "upcoming").length;
  const cancelledToday = todayBookings.filter(b => b.status === "cancelled").length;

  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weeklyBookings = allBookings.filter(b => new Date(b.slotTime) >= weekAgo).length;

  const walkins = await db.select().from(walkinsTable).where(
    and(eq(walkinsTable.providerId, pid), gte(walkinsTable.startTime, today), lt(walkinsTable.startTime, tomorrow))
  );

  const compensation = allBookings
    .filter(b => b.status === "no_show")
    .reduce((sum, b) => sum + (b.compensationAmount ?? 0), 0);

  const data = GetProviderDashboardResponse.parse({
    todayBookings: todayBookings.length,
    tomorrowBookings: tomorrowBookings.length,
    walkinsTodayCount: walkins.length,
    noShowsToday,
    compensationEarned: compensation,
    pendingArrivals,
    weeklyBookings,
    cancelledToday,
  });
  res.json(data);
});

router.get("/provider/dashboard/upcoming", requireProvider, async (req, res) => {
  const u = getUser(req);
  const pid = u.providerId!;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const bookings = await db.select().from(bookingsTable).where(
    and(eq(bookingsTable.providerId, pid), eq(bookingsTable.status, "upcoming"),
      gte(bookingsTable.slotTime, today), lt(bookingsTable.slotTime, tomorrow))
  );

  const users = await db.query.usersTable.findMany();
  const services = await db.query.servicesTable.findMany();
  const userMap = Object.fromEntries(users.map(u => [u.id, u]));
  const serviceMap = Object.fromEntries(services.map(s => [s.id, s]));

  const data = GetProviderUpcomingBookingsResponse.parse(bookings.map(b => ({
    id: b.id,
    providerId: b.providerId,
    userId: b.userId,
    serviceId: b.serviceId,
    resourceId: b.resourceId ?? null,
    userName: userMap[b.userId]?.name ?? "Unknown",
    userPhone: userMap[b.userId]?.phone ?? "",
    serviceName: serviceMap[b.serviceId]?.name ?? "Unknown",
    slotTime: b.slotTime.toISOString(),
    durationMinutes: b.durationMinutes,
    status: b.status,
    noShowType: b.noShowType ?? null,
    platformFee: b.platformFee,
    refundAmount: b.refundAmount ?? null,
    compensationAmount: b.compensationAmount ?? null,
    createdAt: b.createdAt.toISOString(),
  })));

  res.json(data);
});

export default router;
