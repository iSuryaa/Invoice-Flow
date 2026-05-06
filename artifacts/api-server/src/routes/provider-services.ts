import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { servicesTable, serviceResourcesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireProvider, getUser } from "../lib/auth";
import {
  CreateProviderServiceBody,
  UpdateProviderServiceBody,
  GetProviderServiceParams,
  UpdateProviderServiceParams,
  DeleteProviderServiceParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function getServiceWithResources(serviceId: number) {
  const [svc] = await db.select().from(servicesTable).where(eq(servicesTable.id, serviceId));
  if (!svc) return null;
  const links = await db.select().from(serviceResourcesTable).where(eq(serviceResourcesTable.serviceId, serviceId));
  return { ...svc, resourceIds: links.map(l => l.resourceId) };
}

function formatService(svc: typeof servicesTable.$inferSelect & { resourceIds: number[] }) {
  return {
    id: svc.id,
    providerId: svc.providerId,
    name: svc.name,
    description: svc.description ?? null,
    durationMinutes: svc.durationMinutes,
    price: svc.price,
    isActive: svc.isActive,
    resourceIds: svc.resourceIds,
    createdAt: svc.createdAt.toISOString(),
  };
}

router.get("/provider/services", requireProvider, async (req, res) => {
  const u = getUser(req);
  const services = await db.select().from(servicesTable).where(eq(servicesTable.providerId, u.providerId!));
  const result = await Promise.all(services.map(async s => {
    const links = await db.select().from(serviceResourcesTable).where(eq(serviceResourcesTable.serviceId, s.id));
    return { ...s, resourceIds: links.map(l => l.resourceId) };
  }));
  res.json(result.map(formatService));
});

router.post("/provider/services", requireProvider, async (req, res) => {
  const u = getUser(req);
  const parse = CreateProviderServiceBody.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const { resourceIds, ...rest } = parse.data;
  const [svc] = await db.insert(servicesTable).values({ ...rest, providerId: u.providerId! }).returning();
  if (resourceIds?.length) {
    await db.insert(serviceResourcesTable).values(resourceIds.map(rid => ({ serviceId: svc.id, resourceId: rid })));
  }
  const result = await getServiceWithResources(svc.id);
  res.status(201).json(formatService(result!));
});

router.get("/provider/services/:serviceId", requireProvider, async (req, res) => {
  const p = GetProviderServiceParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const result = await getServiceWithResources(p.data.serviceId);
  if (!result) { res.status(404).json({ error: "Not found" }); return; }
  res.json(formatService(result));
});

router.patch("/provider/services/:serviceId", requireProvider, async (req, res) => {
  const p = UpdateProviderServiceParams.safeParse(req.params);
  const b = UpdateProviderServiceBody.safeParse(req.body);
  if (!p.success || !b.success) { res.status(400).json({ error: "Invalid request" }); return; }
  const { resourceIds, ...rest } = b.data;
  const updates: Partial<typeof servicesTable.$inferInsert> = {};
  if (rest.name != null) updates.name = rest.name;
  if (rest.description != null) updates.description = rest.description;
  if (rest.durationMinutes != null) updates.durationMinutes = rest.durationMinutes;
  if (rest.price != null) updates.price = rest.price;
  if (rest.isActive != null) updates.isActive = rest.isActive;
  if (Object.keys(updates).length) {
    await db.update(servicesTable).set(updates).where(eq(servicesTable.id, p.data.serviceId));
  }
  if (resourceIds != null) {
    await db.delete(serviceResourcesTable).where(eq(serviceResourcesTable.serviceId, p.data.serviceId));
    if (resourceIds.length) {
      await db.insert(serviceResourcesTable).values(resourceIds.map(rid => ({ serviceId: p.data.serviceId, resourceId: rid })));
    }
  }
  const result = await getServiceWithResources(p.data.serviceId);
  res.json(formatService(result!));
});

router.delete("/provider/services/:serviceId", requireProvider, async (req, res) => {
  const p = DeleteProviderServiceParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  await db.delete(serviceResourcesTable).where(eq(serviceResourcesTable.serviceId, p.data.serviceId));
  await db.delete(servicesTable).where(eq(servicesTable.id, p.data.serviceId));
  res.json({ success: true });
});

export default router;
