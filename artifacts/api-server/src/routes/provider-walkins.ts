import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { walkinsTable, servicesTable, slotBlocksTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireProvider, getUser } from "../lib/auth";
import {
  ListProviderWalkinsQueryParams,
  CreateProviderWalkinBody,
  UpdateProviderWalkinParams,
  UpdateProviderWalkinBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function formatWalkin(w: typeof walkinsTable.$inferSelect) {
  const [service] = await db.select().from(servicesTable).where(eq(servicesTable.id, w.serviceId));
  return {
    id: w.id,
    providerId: w.providerId,
    serviceId: w.serviceId,
    resourceId: w.resourceId ?? null,
    serviceName: service?.name ?? "Unknown",
    customerName: w.customerName ?? null,
    startTime: w.startTime.toISOString(),
    estimatedEndTime: w.estimatedEndTime.toISOString(),
    status: w.status,
    createdAt: w.createdAt.toISOString(),
  };
}

function toHHMM(date: Date): string {
  return date.toISOString().substring(11, 16);
}

router.get("/provider/walkins", requireProvider, async (req, res) => {
  const u = getUser(req);
  const q = ListProviderWalkinsQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }

  const dateStr = q.data.date ?? new Date().toISOString().split("T")[0];
  const from = new Date(dateStr!);
  const to = new Date(from);
  to.setDate(to.getDate() + 1);

  const walkins = await db.select().from(walkinsTable).where(
    eq(walkinsTable.providerId, u.providerId!)
  );
  const filtered = walkins.filter(w => w.startTime >= from && w.startTime < to);
  res.json(await Promise.all(filtered.map(formatWalkin)));
});

router.post("/provider/walkins", requireProvider, async (req, res) => {
  const u = getUser(req);
  const parse = CreateProviderWalkinBody.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "Invalid body" }); return; }

  const [service] = await db.select().from(servicesTable).where(eq(servicesTable.id, parse.data.serviceId));
  const startTime = new Date(parse.data.startTime);
  const estimatedEndTime = new Date(startTime.getTime() + (service?.durationMinutes ?? 30) * 60000);

  const [walkin] = await db.insert(walkinsTable).values({
    providerId: u.providerId!,
    serviceId: parse.data.serviceId,
    resourceId: parse.data.resourceId ?? null,
    customerName: parse.data.customerName ?? null,
    startTime,
    estimatedEndTime,
  }).returning();

  await db.insert(slotBlocksTable).values({
    providerId: u.providerId!,
    resourceId: parse.data.resourceId ?? null,
    date: startTime.toISOString().split("T")[0]!,
    startTime: toHHMM(startTime),
    endTime: toHHMM(estimatedEndTime),
    reason: `Walk-in: ${walkin.customerName ?? "Anonymous"}`,
    isFullDay: 0,
    type: "walkin",
    walkinId: walkin.id,
  });

  res.status(201).json(await formatWalkin(walkin));
});

router.patch("/provider/walkins/:walkinId", requireProvider, async (req, res) => {
  const p = UpdateProviderWalkinParams.safeParse(req.params);
  const b = UpdateProviderWalkinBody.safeParse(req.body);
  if (!p.success || !b.success) { res.status(400).json({ error: "Invalid request" }); return; }

  const [w] = await db.update(walkinsTable).set({ status: b.data.status }).where(eq(walkinsTable.id, p.data.walkinId)).returning();

  if (b.data.status === "cancelled" || b.data.status === "completed") {
    await db.delete(slotBlocksTable).where(eq(slotBlocksTable.walkinId, p.data.walkinId));
  }

  res.json(await formatWalkin(w));
});

export default router;
