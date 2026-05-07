import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, bookingsTable, servicesTable, transactionsTable } from "@workspace/db";
import { eq, ilike, or } from "drizzle-orm";
import { requireSuperAdmin, getUser } from "../lib/auth";
import {
  ListSuperUsersQueryParams,
  GetSuperUserParams,
  UpdateSuperUserParams,
  UpdateSuperUserBody,
  DeleteSuperUserParams,
  IssueUserRefundParams,
  IssueUserRefundBody,
} from "@workspace/api-zod";
import { auditLog } from "./super-audit";

const router: IRouter = Router();

async function getUserDetail(userId: number) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) return null;
  const bookings = await db.select().from(bookingsTable).where(eq(bookingsTable.userId, userId));
  const transactions = await db.select().from(transactionsTable).where(eq(transactionsTable.userId, userId));
  const totalSpent = transactions.filter(t => t.type === "platform_fee").reduce((s, t) => s + t.amount, 0);

  const history = await Promise.all(bookings.slice(0, 20).map(async b => {
    const [service] = await db.select().from(servicesTable).where(eq(servicesTable.id, b.serviceId));
    return {
      id: b.id, providerId: b.providerId, userId: b.userId, serviceId: b.serviceId,
      resourceId: b.resourceId ?? null, userName: user.name, userPhone: user.phone,
      serviceName: service?.name ?? "Unknown", slotTime: b.slotTime.toISOString(),
      durationMinutes: b.durationMinutes, status: b.status, noShowType: b.noShowType ?? null,
      platformFee: b.platformFee, refundAmount: b.refundAmount ?? null, compensationAmount: b.compensationAmount ?? null,
      createdAt: b.createdAt.toISOString(),
    };
  }));

  return {
    id: user.id, name: user.name, email: user.email, phone: user.phone, status: user.status,
    noShowCount: user.noShowCount, strikeCount: user.strikeCount,
    bookingHistory: history, totalBookings: bookings.length, totalSpent,
    createdAt: user.createdAt.toISOString(),
  };
}

router.get("/super/users", requireSuperAdmin, async (req, res) => {
  const q = ListSuperUsersQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }
  const { search, status, page = 1, limit = 20 } = q.data;

  let users = await db.select().from(usersTable);
  if (status) users = users.filter(u => u.status === status);
  if (search) {
    const s = search.toLowerCase();
    users = users.filter(u => u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s) || u.phone.includes(s));
  }
  const total = users.length;
  const paginated = users.slice((page - 1) * limit, page * limit);
  const bookings = await db.select().from(bookingsTable);

  res.json({
    data: paginated.map(u => ({
      id: u.id, name: u.name, email: u.email, phone: u.phone, status: u.status,
      noShowCount: u.noShowCount, strikeCount: u.strikeCount,
      totalBookings: bookings.filter(b => b.userId === u.id).length,
      createdAt: u.createdAt.toISOString(),
    })),
    total, page, limit,
  });
});

router.get("/super/users/:userId", requireSuperAdmin, async (req, res) => {
  const p = GetSuperUserParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const detail = await getUserDetail(p.data.userId);
  if (!detail) { res.status(404).json({ error: "Not found" }); return; }
  res.json(detail);
});

router.patch("/super/users/:userId", requireSuperAdmin, async (req, res) => {
  const p = UpdateSuperUserParams.safeParse(req.params);
  const b = UpdateSuperUserBody.safeParse(req.body);
  if (!p.success || !b.success) { res.status(400).json({ error: "Invalid request" }); return; }
  const admin = getUser(req);
  const updates: Partial<typeof usersTable.$inferInsert> = {};
  if (b.data.status != null) updates.status = b.data.status;
  if (b.data.strikeCount != null) updates.strikeCount = b.data.strikeCount;
  await db.update(usersTable).set(updates).where(eq(usersTable.id, p.data.userId));
  await auditLog(admin.id, "UPDATE_USER", "user", p.data.userId, `Updated user ${p.data.userId}: ${JSON.stringify(updates)}${b.data.reason ? ` reason: ${b.data.reason}` : ""}`);
  const detail = await getUserDetail(p.data.userId);
  res.json(detail);
});

router.delete("/super/users/:userId", requireSuperAdmin, async (req, res) => {
  const p = DeleteSuperUserParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const admin = getUser(req);
  await db.update(usersTable).set({ name: "Deleted User", email: `deleted_${p.data.userId}@quickbook.invalid`, phone: "" }).where(eq(usersTable.id, p.data.userId));
  await auditLog(admin.id, "DELETE_USER", "user", p.data.userId, `Anonymised user ${p.data.userId}`);
  res.json({ success: true });
});

router.post("/super/users/:userId/reset-strikes", requireSuperAdmin, async (req, res) => {
  const p = GetSuperUserParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const admin = getUser(req);
  await db.update(usersTable).set({ noShowCount: 0, strikeCount: 0, status: "active" }).where(eq(usersTable.id, p.data.userId));
  await auditLog(admin.id, "RESET_STRIKES", "user", p.data.userId, `Reset strikes for user ${p.data.userId}`);
  res.json({ success: true });
});

router.post("/super/users/:userId/suspend", requireSuperAdmin, async (req, res) => {
  const p = GetSuperUserParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const admin = getUser(req);
  const reason = req.body?.reason ?? "Manual suspension by admin";
  await db.update(usersTable).set({ status: "suspended" }).where(eq(usersTable.id, p.data.userId));
  await auditLog(admin.id, "SUSPEND_USER", "user", p.data.userId, `Suspended user ${p.data.userId}: ${reason}`);
  res.json({ success: true });
});

router.post("/super/users/:userId/unsuspend", requireSuperAdmin, async (req, res) => {
  const p = GetSuperUserParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const admin = getUser(req);
  await db.update(usersTable).set({ status: "active" }).where(eq(usersTable.id, p.data.userId));
  await auditLog(admin.id, "UNSUSPEND_USER", "user", p.data.userId, `Unsuspended user ${p.data.userId}`);
  res.json({ success: true });
});

router.post("/super/users/:userId/refund", requireSuperAdmin, async (req, res) => {
  const p = IssueUserRefundParams.safeParse(req.params);
  const b = IssueUserRefundBody.safeParse(req.body);
  if (!p.success || !b.success) { res.status(400).json({ error: "Invalid request" }); return; }
  const admin = getUser(req);
  await db.insert(transactionsTable).values({
    bookingId: b.data.bookingId,
    userId: p.data.userId,
    type: "refund",
    amount: b.data.amount,
    status: "completed",
  });
  await auditLog(admin.id, "ISSUE_REFUND", "user", p.data.userId, `Refund $${b.data.amount} for booking ${b.data.bookingId}: ${b.data.reason}`);
  res.json({ success: true });
});

export default router;
