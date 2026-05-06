import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { resourcesTable, serviceResourcesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireProvider, getUser } from "../lib/auth";
import {
  CreateProviderResourceBody,
  UpdateProviderResourceBody,
  UpdateProviderResourceParams,
  DeleteProviderResourceParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function getResourceWithServices(resourceId: number) {
  const [r] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, resourceId));
  if (!r) return null;
  const links = await db.select().from(serviceResourcesTable).where(eq(serviceResourcesTable.resourceId, resourceId));
  return { ...r, assignedServiceIds: links.map(l => l.serviceId) };
}

function formatResource(r: typeof resourcesTable.$inferSelect & { assignedServiceIds: number[] }) {
  return {
    id: r.id,
    providerId: r.providerId,
    name: r.name,
    type: r.type,
    isActive: r.isActive,
    assignedServiceIds: r.assignedServiceIds,
  };
}

router.get("/provider/resources", requireProvider, async (req, res) => {
  const u = getUser(req);
  const resources = await db.select().from(resourcesTable).where(eq(resourcesTable.providerId, u.providerId!));
  const result = await Promise.all(resources.map(async r => {
    const links = await db.select().from(serviceResourcesTable).where(eq(serviceResourcesTable.resourceId, r.id));
    return { ...r, assignedServiceIds: links.map(l => l.serviceId) };
  }));
  res.json(result.map(formatResource));
});

router.post("/provider/resources", requireProvider, async (req, res) => {
  const u = getUser(req);
  const parse = CreateProviderResourceBody.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const { assignedServiceIds, ...rest } = parse.data;
  const [resource] = await db.insert(resourcesTable).values({ ...rest, providerId: u.providerId! }).returning();
  if (assignedServiceIds?.length) {
    await db.insert(serviceResourcesTable).values(assignedServiceIds.map(sid => ({ serviceId: sid, resourceId: resource.id })));
  }
  const result = await getResourceWithServices(resource.id);
  res.status(201).json(formatResource(result!));
});

router.patch("/provider/resources/:resourceId", requireProvider, async (req, res) => {
  const p = UpdateProviderResourceParams.safeParse(req.params);
  const b = UpdateProviderResourceBody.safeParse(req.body);
  if (!p.success || !b.success) { res.status(400).json({ error: "Invalid request" }); return; }
  const { assignedServiceIds, ...rest } = b.data;
  const updates: Partial<typeof resourcesTable.$inferInsert> = {};
  if (rest.name != null) updates.name = rest.name;
  if (rest.type != null) updates.type = rest.type;
  if (rest.isActive != null) updates.isActive = rest.isActive;
  if (Object.keys(updates).length) {
    await db.update(resourcesTable).set(updates).where(eq(resourcesTable.id, p.data.resourceId));
  }
  if (assignedServiceIds != null) {
    await db.delete(serviceResourcesTable).where(eq(serviceResourcesTable.resourceId, p.data.resourceId));
    if (assignedServiceIds.length) {
      await db.insert(serviceResourcesTable).values(assignedServiceIds.map(sid => ({ serviceId: sid, resourceId: p.data.resourceId })));
    }
  }
  const result = await getResourceWithServices(p.data.resourceId);
  res.json(formatResource(result!));
});

router.delete("/provider/resources/:resourceId", requireProvider, async (req, res) => {
  const p = DeleteProviderResourceParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  await db.delete(serviceResourcesTable).where(eq(serviceResourcesTable.resourceId, p.data.resourceId));
  await db.delete(resourcesTable).where(eq(resourcesTable.id, p.data.resourceId));
  res.json({ success: true });
});

export default router;
