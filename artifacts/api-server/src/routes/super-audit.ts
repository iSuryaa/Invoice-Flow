import { db } from "@workspace/db";
import { auditLogsTable, adminUsersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { requireSuperAdmin } from "../lib/auth";
import { ListAuditLogsQueryParams } from "@workspace/api-zod";

export async function auditLog(adminId: number, action: string, entityType: string, entityId: number | null, description: string) {
  await db.insert(auditLogsTable).values({ adminId, action, entityType, entityId: entityId ?? null, description });
}

const router: IRouter = Router();

router.get("/super/audit-logs", requireSuperAdmin, async (req, res) => {
  const q = ListAuditLogsQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }
  const { search, adminId, from, to, page = 1, limit = 50 } = q.data;

  let logs = await db.select().from(auditLogsTable);
  if (adminId) logs = logs.filter(l => l.adminId === adminId);
  if (from) logs = logs.filter(l => new Date(l.createdAt) >= new Date(from));
  if (to) logs = logs.filter(l => new Date(l.createdAt) <= new Date(to));
  if (search) {
    const s = search.toLowerCase();
    logs = logs.filter(l => l.action.toLowerCase().includes(s) || l.description.toLowerCase().includes(s) || l.entityType.toLowerCase().includes(s));
  }

  const total = logs.length;
  const paginated = logs.slice((page - 1) * limit, page * limit);
  const admins = await db.select().from(adminUsersTable);
  const adminMap = Object.fromEntries(admins.map(a => [a.id, a.name]));

  res.json({
    data: paginated.map(l => ({
      id: l.id,
      adminId: l.adminId,
      adminName: adminMap[l.adminId] ?? "Unknown",
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId ?? null,
      description: l.description,
      createdAt: l.createdAt.toISOString(),
    })),
    total, page, limit,
  });
});

export default router;
