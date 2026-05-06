import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { providersTable, bookingsTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireSuperAdmin, getUser } from "../lib/auth";
import {
  ListSuperProvidersQueryParams,
  GetSuperProviderParams,
  UpdateSuperProviderParams,
  UpdateSuperProviderBody,
} from "@workspace/api-zod";
import { auditLog } from "./super-audit";

const router: IRouter = Router();

async function getProviderStats(providerId: number) {
  const bookings = await db.select().from(bookingsTable).where(eq(bookingsTable.providerId, providerId));
  const transactions = await db.select().from(transactionsTable).where(eq(transactionsTable.providerId, providerId));
  const totalRevenue = transactions.filter(t => t.type === "platform_fee").reduce((s, t) => s + t.amount, 0);
  const compensationOwed = transactions.filter(t => t.type === "compensation").reduce((s, t) => s + t.amount, 0);
  return { totalBookings: bookings.length, totalRevenue, compensationOwed };
}

router.get("/super/providers", requireSuperAdmin, async (req, res) => {
  const q = ListSuperProvidersQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid query" }); return; }
  const { search, category, city, status, page = 1, limit = 20 } = q.data;

  let providers = await db.select().from(providersTable);
  if (status) providers = providers.filter(p => p.status === status);
  if (category) providers = providers.filter(p => p.category.toLowerCase().includes(category.toLowerCase()));
  if (city) providers = providers.filter(p => p.city.toLowerCase().includes(city.toLowerCase()));
  if (search) {
    const s = search.toLowerCase();
    providers = providers.filter(p => p.businessName.toLowerCase().includes(s) || p.contactEmail.toLowerCase().includes(s));
  }

  const total = providers.length;
  const paginated = providers.slice((page - 1) * limit, page * limit);

  const data = await Promise.all(paginated.map(async p => {
    const stats = await getProviderStats(p.id);
    return { id: p.id, businessName: p.businessName, category: p.category, city: p.city, status: p.status, ...stats, createdAt: p.createdAt.toISOString() };
  }));

  res.json({ data, total, page, limit });
});

router.get("/super/providers/:providerId", requireSuperAdmin, async (req, res) => {
  const p = GetSuperProviderParams.safeParse(req.params);
  if (!p.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, p.data.providerId));
  if (!provider) { res.status(404).json({ error: "Not found" }); return; }
  const stats = await getProviderStats(provider.id);
  res.json({
    id: provider.id, businessName: provider.businessName, category: provider.category,
    address: provider.address, city: provider.city, contactPhone: provider.contactPhone,
    contactEmail: provider.contactEmail, status: provider.status, ...stats,
    noShowCompensationSplit: provider.noShowCompensationSplit,
    platformFeeOverride: provider.platformFeeOverride ?? null,
    createdAt: provider.createdAt.toISOString(),
  });
});

router.patch("/super/providers/:providerId", requireSuperAdmin, async (req, res) => {
  const p = UpdateSuperProviderParams.safeParse(req.params);
  const b = UpdateSuperProviderBody.safeParse(req.body);
  if (!p.success || !b.success) { res.status(400).json({ error: "Invalid request" }); return; }
  const admin = getUser(req);
  const updates: Partial<typeof providersTable.$inferInsert> = {};
  const d = b.data;
  if (d.status != null) updates.status = d.status;
  if (d.businessName != null) updates.businessName = d.businessName;
  if (d.address != null) updates.address = d.address;
  if (d.city != null) updates.city = d.city;
  if (d.contactPhone != null) updates.contactPhone = d.contactPhone;
  if (d.contactEmail != null) updates.contactEmail = d.contactEmail;
  if (d.noShowCompensationSplit != null) updates.noShowCompensationSplit = d.noShowCompensationSplit;
  if (d.platformFeeOverride != null) updates.platformFeeOverride = d.platformFeeOverride;

  const [provider] = await db.update(providersTable).set(updates).where(eq(providersTable.id, p.data.providerId)).returning();
  await auditLog(admin.id, "UPDATE_PROVIDER", "provider", p.data.providerId, `Updated provider ${p.data.providerId}: ${JSON.stringify(updates)}${d.reason ? ` reason: ${d.reason}` : ""}`);
  const stats = await getProviderStats(provider.id);
  res.json({
    id: provider.id, businessName: provider.businessName, category: provider.category,
    address: provider.address, city: provider.city, contactPhone: provider.contactPhone,
    contactEmail: provider.contactEmail, status: provider.status, ...stats,
    noShowCompensationSplit: provider.noShowCompensationSplit,
    platformFeeOverride: provider.platformFeeOverride ?? null,
    createdAt: provider.createdAt.toISOString(),
  });
});

export default router;
