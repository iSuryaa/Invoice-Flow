import { pgTable, serial, integer, real, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { adminUsersTable } from "./admin-users";

export const refundMethodEnum = pgEnum("refund_method", ["reverse_transaction", "wallet_credit"]);

export const systemConfigTable = pgTable("system_config", {
  id: serial("id").primaryKey(),
  defaultGracePeriodMinutes: integer("default_grace_period_minutes").notNull().default(15),
  noShowStrikeThreshold: integer("no_show_strike_threshold").notNull().default(3),
  noShowStrikeWindowDays: integer("no_show_strike_window_days").notNull().default(90),
  suspensionOnStrikesEnabled: integer("suspension_on_strikes_enabled").notNull().default(1),
  reminderEnabled: integer("reminder_enabled").notNull().default(1),
  reminderLeadTimeMinutes: integer("reminder_lead_time_minutes").notNull().default(60),
  disputeWindowHours: integer("dispute_window_hours").notNull().default(24),
  platformGuaranteeEnabled: integer("platform_guarantee_enabled").notNull().default(1),
  platformGuaranteeWaitMinutes: integer("platform_guarantee_wait_minutes").notNull().default(15),
  defaultRefundPercentage24h: real("default_refund_percentage_24h").notNull().default(100),
  defaultRefundPercentage1to24h: real("default_refund_percentage_1_to_24h").notNull().default(50),
  defaultCompensationSplit: real("default_compensation_split").notNull().default(0.5),
  refundMethod: refundMethodEnum("refund_method").notNull().default("reverse_transaction"),
});

export type SystemConfig = typeof systemConfigTable.$inferSelect;

export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id").notNull().references(() => adminUsersTable.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type AuditLog = typeof auditLogsTable.$inferSelect;
