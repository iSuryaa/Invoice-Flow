import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable, providersTable, bookingsTable, disputesTable, transactionsTable,
} from "@workspace/db";
import { eq, and, gte, sql } from "drizzle-orm";
import { requireSuperAdmin } from "../lib/auth";

const router: IRouter = Router();

router.get("/super/dashboard", requireSuperAdmin, async (_req, res) => {
  const users = await db.select().from(usersTable);
  const providers = await db.select().from(providersTable);
  const bookings = await db.select().from(bookingsTable);
  const disputes = await db.select().from(disputesTable);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  const todayBookings = bookings.filter(b => new Date(b.slotTime) >= today && new Date(b.slotTime) < tomorrow);
  const transactions = await db.select().from(transactionsTable);
  const revToday = transactions.filter(t => new Date(t.createdAt) >= today && t.type === "platform_fee").reduce((s, t) => s + t.amount, 0);
  const revMonth = transactions.filter(t => new Date(t.createdAt) >= firstOfMonth && t.type === "platform_fee").reduce((s, t) => s + t.amount, 0);

  const completed = bookings.filter(b => b.status === "completed" || b.status === "cancelled" || b.status === "no_show");
  const cancellationRate = completed.length ? bookings.filter(b => b.status === "cancelled").length / completed.length : 0;
  const noShowRate = completed.length ? bookings.filter(b => b.status === "no_show").length / completed.length : 0;

  res.json({
    totalUsers: users.length,
    activeProviders: providers.filter(p => p.status === "active").length,
    bookingsToday: todayBookings.length,
    revenueToday: revToday,
    revenueThisMonth: revMonth,
    cancellationRate: Math.round(cancellationRate * 100),
    noShowRate: Math.round(noShowRate * 100),
    pendingDisputes: disputes.filter(d => d.status === "open").length,
    pendingProviderApprovals: providers.filter(p => p.status === "pending").length,
    flaggedUsers: users.filter(u => u.status === "flagged").length,
  });
});

router.get("/super/dashboard/revenue-trend", requireSuperAdmin, async (_req, res) => {
  const transactions = await db.select().from(transactionsTable);
  const bookings = await db.select().from(bookingsTable);

  const result: { date: string; revenue: number; bookings: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    const dateStr = d.toISOString().split("T")[0]!;
    const rev = transactions.filter(t => new Date(t.createdAt) >= d && new Date(t.createdAt) < next && t.type === "platform_fee").reduce((s, t) => s + t.amount, 0);
    const bkgs = bookings.filter(b => new Date(b.createdAt) >= d && new Date(b.createdAt) < next).length;
    result.push({ date: dateStr, revenue: rev, bookings: bkgs });
  }
  res.json(result);
});

router.get("/super/dashboard/category-performance", requireSuperAdmin, async (_req, res) => {
  const providers = await db.select().from(providersTable);
  const bookings = await db.select().from(bookingsTable);
  const transactions = await db.select().from(transactionsTable);

  const categories = [...new Set(providers.map(p => p.category))];
  const result = categories.map(cat => {
    const catProviderIds = providers.filter(p => p.category === cat).map(p => p.id);
    const catBookings = bookings.filter(b => catProviderIds.includes(b.providerId));
    const catRevenue = transactions.filter(t => t.providerId != null && catProviderIds.includes(t.providerId) && t.type === "platform_fee").reduce((s, t) => s + t.amount, 0);
    const completed = catBookings.filter(b => ["completed", "cancelled", "no_show"].includes(b.status));
    const noShowRate = completed.length ? catBookings.filter(b => b.status === "no_show").length / completed.length : 0;
    return {
      category: cat,
      bookings: catBookings.length,
      revenue: catRevenue,
      noShowRate: Math.round(noShowRate * 100),
      activeProviders: providers.filter(p => p.category === cat && p.status === "active").length,
    };
  });
  res.json(result);
});

export default router;
