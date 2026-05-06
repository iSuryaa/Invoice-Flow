import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { transactionsTable, platformFeesTable, usersTable, providersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireSuperAdmin, getUser } from "../lib/auth";
import {
  ListSuperTransactionsQueryParams,
  UpdatePlatformFeeBody,
} from "@workspace/api-zod";
import { auditLog } from "./super-audit";

const router: IRouter = Router();

router.get("/super/financials/summary", requireSuperAdmin, async (_req, res) => {
  const transactions = await db.select().from(transactionsTable);
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const totalRevenue = transactions.filter(t => t.type === "platform_fee").reduce((s, t) => s + t.amount, 0);
  const totalRefunds = transactions.filter(t => t.type === "refund").reduce((s, t) => s + t.amount, 0);
  const totalCompensationPaid = transactions.filter(t => t.type === "compensation").reduce((s, t) => s + t.amount, 0);
  const revenueThisMonth = transactions.filter(t => t.type === "platform_fee" && new Date(t.createdAt) >= firstOfMonth).reduce((s, t) => s + t.amount, 0);
  const refundsThisMonth = transactions.filter(t => t.type === "refund" && new Date(t.createdAt) >= firstOfMonth).reduce((s, t) => s + t.amount, 0);

  res.json({
    totalRevenue, totalRefunds, totalCompensationPaid,
    netRevenue: totalRevenue - totalRefunds - totalCompensationPaid,
    revenueThisMonth, refundsThisMonth,
  });
});

router.get("/super/financials/transactions", requireSuperAdmin, async (req, res) => {
  const q = ListSuperTransactionsQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }
  const { type, from, to, page = 1, limit = 20 } = q.data;

  let txns = await db.select().from(transactionsTable);
  if (type) txns = txns.filter(t => t.type === type);
  if (from) txns = txns.filter(t => new Date(t.createdAt) >= new Date(from));
  if (to) txns = txns.filter(t => new Date(t.createdAt) <= new Date(to));

  const total = txns.length;
  const paginated = txns.slice((page - 1) * limit, page * limit);
  const users = await db.select().from(usersTable);
  const providers = await db.select().from(providersTable);
  const userMap = Object.fromEntries(users.map(u => [u.id, u]));
  const providerMap = Object.fromEntries(providers.map(p => [p.id, p]));

  res.json({
    data: paginated.map(t => ({
      id: t.id, bookingId: t.bookingId ?? null,
      userId: t.userId ?? null, userName: t.userId ? (userMap[t.userId]?.name ?? null) : null,
      providerId: t.providerId ?? null, providerName: t.providerId ? (providerMap[t.providerId]?.businessName ?? null) : null,
      type: t.type, amount: t.amount, status: t.status,
      createdAt: t.createdAt.toISOString(),
    })),
    total, page, limit,
  });
});

router.get("/super/financials/fees", requireSuperAdmin, async (_req, res) => {
  const fees = await db.select().from(platformFeesTable);
  const providers = await db.select().from(providersTable);
  const providerMap = Object.fromEntries(providers.map(p => [p.id, p]));
  res.json(fees.map(f => ({
    id: f.id, category: f.category ?? null,
    providerId: f.providerId ?? null,
    providerName: f.providerId ? (providerMap[f.providerId]?.businessName ?? null) : null,
    feeAmount: f.feeAmount, isDefault: f.isDefault === 1,
  })));
});

router.put("/super/financials/fees", requireSuperAdmin, async (req, res) => {
  const b = UpdatePlatformFeeBody.safeParse(req.body);
  if (!b.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const admin = getUser(req);

  const existing = await db.select().from(platformFeesTable);
  let fee = existing.find(f =>
    (b.data.category != null ? f.category === b.data.category : f.category == null) &&
    (b.data.providerId != null ? f.providerId === b.data.providerId : f.providerId == null)
  );

  if (fee) {
    const [updated] = await db.update(platformFeesTable).set({ feeAmount: b.data.feeAmount }).where(eq(platformFeesTable.id, fee.id)).returning();
    fee = updated;
  } else {
    const [created] = await db.insert(platformFeesTable).values({
      category: b.data.category ?? null,
      providerId: b.data.providerId ?? null,
      feeAmount: b.data.feeAmount,
      isDefault: (b.data.category == null && b.data.providerId == null) ? 1 : 0,
    }).returning();
    fee = created;
  }

  await auditLog(admin.id, "UPDATE_PLATFORM_FEE", "platform_fee", fee.id, `Updated fee to $${b.data.feeAmount}`);
  const providers = await db.select().from(providersTable);
  const providerMap = Object.fromEntries(providers.map(p => [p.id, p]));
  res.json({
    id: fee.id, category: fee.category ?? null, providerId: fee.providerId ?? null,
    providerName: fee.providerId ? (providerMap[fee.providerId]?.businessName ?? null) : null,
    feeAmount: fee.feeAmount, isDefault: fee.isDefault === 1,
  });
});

export default router;
