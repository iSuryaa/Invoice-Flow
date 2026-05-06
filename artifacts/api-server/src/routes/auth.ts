import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { adminUsersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { AdminLoginBody, GetAuthMeResponse } from "@workspace/api-zod";
import { signToken, requireAuth, getUser } from "../lib/auth";

const router: IRouter = Router();

router.post("/auth/login", async (req, res) => {
  const parse = AdminLoginBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const { email, password, role } = parse.data;

  const [user] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.email, email));
  if (!user || user.role !== role) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = signToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    providerId: user.providerId,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      providerId: user.providerId,
      createdAt: user.createdAt.toISOString(),
    },
  });
});

router.post("/auth/logout", (_req, res) => {
  res.json({ success: true, message: "Logged out" });
});

router.get("/auth/me", requireAuth, async (req, res) => {
  const u = getUser(req);
  const [user] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, u.id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const data = GetAuthMeResponse.parse({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    providerId: user.providerId,
    createdAt: user.createdAt.toISOString(),
  });
  res.json(data);
});

export default router;
