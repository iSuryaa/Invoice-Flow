import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { disputesTable, usersTable, providersTable, bookingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireSuperAdmin, getUser } from "../lib/auth";
import {
  ListSuperDisputesQueryParams,
  GetSuperDisputeParams,
  ResolveSuperDisputeParams,
  ResolveSuperDisputeBody,
} from "@workspace/api-zod";
import { auditLog } from "./super-audit";

const router: IRouter = Router();

async function formatDispute(d: typeof disputesTable.$inferSelect) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, d.userId));
  const [booking] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, d.bookingId));
  const [provider] = booking ? await db.select().from(providersTable).where(eq(providersTable.id, booking.providerId)) : [null];
  return {
    id: d.id, bookingId: d.bookingId, userId: d.userId,
    userName: user?.name ?? "Unknown",
    providerName: provider?.businessName ?? "Unknown",
    userClaim: d.userClaim, status: d.status,
    resolution: d.resolution ?? null,
    resolvedBy: d.resolvedBy ?? null,
    resolvedAt: d.resolvedAt ? d.resolvedAt.toISOString() : null,
    createdAt: d.createdAt.toISOString(),
  };
}

router.get("/super/disputes", requireSuperAdmin, async (req, res) => {
  const q = ListSuperDisputesQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }
  const { status, page = 1, limit = 20 } = q.data;

  let disputes = await db.select().from(disputesTable);
  if (status) disputes = disputes.filter(d => d.status === status);

  const total = disputes.length;
  const paginated = disputes.slice((page - 1) * limit, page * limit);
  const data = await Promise.all(paginated.map(formatDispute));
  res.json({ data, total, page, limit });
});

router.get("/super/disputes/:disputeId", requireSuperAdmin, async (req, res) => {
  const p = GetSuperDisputeParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const [d] = await db.select().from(disputesTable).where(eq(disputesTable.id, p.data.disputeId));
  if (!d) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await formatDispute(d));
});

router.post("/super/disputes/:disputeId/resolve", requireSuperAdmin, async (req, res) => {
  const p = ResolveSuperDisputeParams.safeParse(req.params);
  const b = ResolveSuperDisputeBody.safeParse(req.body);
  if (!p.success || !b.success) { res.status(400).json({ error: "Invalid request" }); return; }
  const admin = getUser(req);

  const newStatus = b.data.action === "grant_refund" ? "resolved" : "rejected";
  const [d] = await db.update(disputesTable).set({
    status: newStatus,
    resolution: b.data.resolution,
    resolvedBy: admin.id,
    resolvedAt: new Date(),
  }).where(eq(disputesTable.id, p.data.disputeId)).returning();

  await auditLog(admin.id, "RESOLVE_DISPUTE", "dispute", p.data.disputeId, `${newStatus} dispute ${p.data.disputeId}: ${b.data.resolution}`);
  res.json(await formatDispute(d));
});

export default router;
