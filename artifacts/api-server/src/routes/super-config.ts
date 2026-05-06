import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { systemConfigTable } from "@workspace/db";
import { requireSuperAdmin, getUser } from "../lib/auth";
import { UpdateSystemConfigBody } from "@workspace/api-zod";
import { auditLog } from "./super-audit";

const router: IRouter = Router();

function formatConfig(c: typeof systemConfigTable.$inferSelect) {
  return {
    defaultGracePeriodMinutes: c.defaultGracePeriodMinutes,
    noShowStrikeThreshold: c.noShowStrikeThreshold,
    noShowStrikeWindowDays: c.noShowStrikeWindowDays,
    suspensionOnStrikesEnabled: c.suspensionOnStrikesEnabled === 1,
    reminderEnabled: c.reminderEnabled === 1,
    reminderLeadTimeMinutes: c.reminderLeadTimeMinutes,
    disputeWindowHours: c.disputeWindowHours,
    platformGuaranteeEnabled: c.platformGuaranteeEnabled === 1,
    platformGuaranteeWaitMinutes: c.platformGuaranteeWaitMinutes,
    defaultRefundPercentage24h: c.defaultRefundPercentage24h,
    defaultRefundPercentage1to24h: c.defaultRefundPercentage1to24h,
    defaultCompensationSplit: c.defaultCompensationSplit,
    refundMethod: c.refundMethod,
  };
}

router.get("/super/config", requireSuperAdmin, async (_req, res) => {
  let [config] = await db.select().from(systemConfigTable);
  if (!config) {
    const [created] = await db.insert(systemConfigTable).values({}).returning();
    config = created;
  }
  res.json(formatConfig(config));
});

router.patch("/super/config", requireSuperAdmin, async (req, res) => {
  const b = UpdateSystemConfigBody.safeParse(req.body);
  if (!b.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const admin = getUser(req);

  let [config] = await db.select().from(systemConfigTable);
  if (!config) {
    await db.insert(systemConfigTable).values({});
    [config] = await db.select().from(systemConfigTable);
  }

  const d = b.data;
  const updates: Partial<typeof systemConfigTable.$inferInsert> = {};
  if (d.defaultGracePeriodMinutes != null) updates.defaultGracePeriodMinutes = d.defaultGracePeriodMinutes;
  if (d.noShowStrikeThreshold != null) updates.noShowStrikeThreshold = d.noShowStrikeThreshold;
  if (d.noShowStrikeWindowDays != null) updates.noShowStrikeWindowDays = d.noShowStrikeWindowDays;
  if (d.suspensionOnStrikesEnabled != null) updates.suspensionOnStrikesEnabled = d.suspensionOnStrikesEnabled ? 1 : 0;
  if (d.reminderEnabled != null) updates.reminderEnabled = d.reminderEnabled ? 1 : 0;
  if (d.reminderLeadTimeMinutes != null) updates.reminderLeadTimeMinutes = d.reminderLeadTimeMinutes;
  if (d.disputeWindowHours != null) updates.disputeWindowHours = d.disputeWindowHours;
  if (d.platformGuaranteeEnabled != null) updates.platformGuaranteeEnabled = d.platformGuaranteeEnabled ? 1 : 0;
  if (d.platformGuaranteeWaitMinutes != null) updates.platformGuaranteeWaitMinutes = d.platformGuaranteeWaitMinutes;
  if (d.defaultRefundPercentage24h != null) updates.defaultRefundPercentage24h = d.defaultRefundPercentage24h;
  if (d.defaultRefundPercentage1to24h != null) updates.defaultRefundPercentage1to24h = d.defaultRefundPercentage1to24h;
  if (d.defaultCompensationSplit != null) updates.defaultCompensationSplit = d.defaultCompensationSplit;
  if (d.refundMethod != null) updates.refundMethod = d.refundMethod;

  const [updated] = await db.update(systemConfigTable).set(updates).returning();
  await auditLog(admin.id, "UPDATE_SYSTEM_CONFIG", "system_config", null, `Updated system config: ${JSON.stringify(updates)}`);
  res.json(formatConfig(updated));
});

export default router;
