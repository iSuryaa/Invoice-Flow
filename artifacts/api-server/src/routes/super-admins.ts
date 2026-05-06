import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { adminUsersTable } from "@workspace/db";
import { requireSuperAdmin } from "../lib/auth";
import { CreateSuperAdminBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/super/admins", requireSuperAdmin, async (_req, res) => {
  const admins = await db.select().from(adminUsersTable);
  res.json(admins.map(a => ({
    id: a.id, email: a.email, name: a.name, role: a.role,
    providerId: a.providerId ?? null,
    createdAt: a.createdAt.toISOString(),
  })));
});

router.post("/super/admins", requireSuperAdmin, async (req, res) => {
  const b = CreateSuperAdminBody.safeParse(req.body);
  if (!b.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const passwordHash = await bcrypt.hash(b.data.password, 10);
  const [admin] = await db.insert(adminUsersTable).values({
    email: b.data.email,
    name: b.data.name,
    passwordHash,
    role: b.data.role,
    providerId: b.data.providerId ?? null,
  }).returning();
  res.status(201).json({
    id: admin.id, email: admin.email, name: admin.name, role: admin.role,
    providerId: admin.providerId ?? null,
    createdAt: admin.createdAt.toISOString(),
  });
});

export default router;
