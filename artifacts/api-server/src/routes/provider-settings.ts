import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { providersTable, providerSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireProvider, getUser } from "../lib/auth";
import {
  UpdateProviderProfileBody,
  UpdateProviderSettingsBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/provider/profile", requireProvider, async (req, res) => {
  const u = getUser(req);
  const [p] = await db.select().from(providersTable).where(eq(providersTable.id, u.providerId!));
  if (!p) { res.status(404).json({ error: "Provider not found" }); return; }
  res.json({
    id: p.id,
    businessName: p.businessName,
    category: p.category,
    address: p.address,
    city: p.city,
    contactPhone: p.contactPhone,
    contactEmail: p.contactEmail,
    logoUrl: p.logoUrl ?? null,
    description: p.description ?? null,
    latitude: p.latitude ?? null,
    longitude: p.longitude ?? null,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
  });
});

router.patch("/provider/profile", requireProvider, async (req, res) => {
  const u = getUser(req);
  const parse = UpdateProviderProfileBody.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const updates: Partial<typeof providersTable.$inferInsert> = {};
  const d = parse.data;
  if (d.businessName != null) updates.businessName = d.businessName;
  if (d.address != null) updates.address = d.address;
  if (d.city != null) updates.city = d.city;
  if (d.contactPhone != null) updates.contactPhone = d.contactPhone;
  if (d.contactEmail != null) updates.contactEmail = d.contactEmail;
  if (d.description != null) updates.description = d.description;
  if (d.latitude != null) updates.latitude = d.latitude;
  if (d.longitude != null) updates.longitude = d.longitude;
  const [p] = await db.update(providersTable).set(updates).where(eq(providersTable.id, u.providerId!)).returning();
  res.json({
    id: p.id,
    businessName: p.businessName,
    category: p.category,
    address: p.address,
    city: p.city,
    contactPhone: p.contactPhone,
    contactEmail: p.contactEmail,
    logoUrl: p.logoUrl ?? null,
    description: p.description ?? null,
    latitude: p.latitude ?? null,
    longitude: p.longitude ?? null,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
  });
});

router.get("/provider/settings", requireProvider, async (req, res) => {
  const u = getUser(req);
  let [s] = await db.select().from(providerSettingsTable).where(eq(providerSettingsTable.providerId, u.providerId!));
  if (!s) {
    const [created] = await db.insert(providerSettingsTable).values({ providerId: u.providerId! }).returning();
    s = created;
  }
  res.json({
    operatingHours: JSON.parse(s.operatingHours),
    holidays: JSON.parse(s.holidays),
    bookingWindowDays: s.bookingWindowDays,
    walkInCapacityPercent: s.walkInCapacityPercent,
    lateToleranceMinutes: s.lateToleranceMinutes,
    compensationEnabled: s.compensationEnabled === 1,
    notifyOnNewBooking: s.notifyOnNewBooking === 1,
    notifyOnCancellation: s.notifyOnCancellation === 1,
  });
});

router.patch("/provider/settings", requireProvider, async (req, res) => {
  const u = getUser(req);
  const parse = UpdateProviderSettingsBody.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const d = parse.data;
  const updates: Partial<typeof providerSettingsTable.$inferInsert> = {};
  if (d.operatingHours != null) updates.operatingHours = JSON.stringify(d.operatingHours);
  if (d.holidays != null) updates.holidays = JSON.stringify(d.holidays);
  if (d.bookingWindowDays != null) updates.bookingWindowDays = d.bookingWindowDays;
  if (d.walkInCapacityPercent != null) updates.walkInCapacityPercent = d.walkInCapacityPercent;
  if (d.lateToleranceMinutes != null) updates.lateToleranceMinutes = d.lateToleranceMinutes;
  if (d.compensationEnabled != null) updates.compensationEnabled = d.compensationEnabled ? 1 : 0;
  if (d.notifyOnNewBooking != null) updates.notifyOnNewBooking = d.notifyOnNewBooking ? 1 : 0;
  if (d.notifyOnCancellation != null) updates.notifyOnCancellation = d.notifyOnCancellation ? 1 : 0;

  let [s] = await db.select().from(providerSettingsTable).where(eq(providerSettingsTable.providerId, u.providerId!));
  if (!s) {
    await db.insert(providerSettingsTable).values({ providerId: u.providerId! });
    [s] = await db.select().from(providerSettingsTable).where(eq(providerSettingsTable.providerId, u.providerId!));
  }
  const [updated] = await db.update(providerSettingsTable).set(updates).where(eq(providerSettingsTable.providerId, u.providerId!)).returning();
  res.json({
    operatingHours: JSON.parse(updated.operatingHours),
    holidays: JSON.parse(updated.holidays),
    bookingWindowDays: updated.bookingWindowDays,
    walkInCapacityPercent: updated.walkInCapacityPercent,
    lateToleranceMinutes: updated.lateToleranceMinutes,
    compensationEnabled: updated.compensationEnabled === 1,
    notifyOnNewBooking: updated.notifyOnNewBooking === 1,
    notifyOnCancellation: updated.notifyOnCancellation === 1,
  });
});

export default router;
