import { pgTable, serial, text, real, timestamp, pgEnum, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const providerStatusEnum = pgEnum("provider_status", ["active", "pending", "suspended", "rejected"]);

export const providersTable = pgTable("providers", {
  id: serial("id").primaryKey(),
  businessName: text("business_name").notNull(),
  category: text("category").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  contactPhone: text("contact_phone").notNull(),
  contactEmail: text("contact_email").notNull(),
  logoUrl: text("logo_url"),
  description: text("description"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  status: providerStatusEnum("status").notNull().default("pending"),
  noShowCompensationSplit: real("no_show_compensation_split").notNull().default(0.5),
  platformFeeOverride: real("platform_fee_override"),
  compensationBalance: real("compensation_balance").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertProviderSchema = createInsertSchema(providersTable).omit({ id: true, createdAt: true });
export type InsertProvider = z.infer<typeof insertProviderSchema>;
export type Provider = typeof providersTable.$inferSelect;

export const providerSettingsTable = pgTable("provider_settings", {
  id: serial("id").primaryKey(),
  providerId: integer("provider_id").notNull().references(() => providersTable.id),
  operatingHours: text("operating_hours").notNull().default("{}"),
  holidays: text("holidays").notNull().default("[]"),
  bookingWindowDays: integer("booking_window_days").notNull().default(30),
  walkInCapacityPercent: integer("walk_in_capacity_percent").notNull().default(20),
  lateToleranceMinutes: integer("late_tolerance_minutes").notNull().default(10),
  compensationEnabled: integer("compensation_enabled").notNull().default(1),
  notifyOnNewBooking: integer("notify_on_new_booking").notNull().default(1),
  notifyOnCancellation: integer("notify_on_cancellation").notNull().default(1),
});

export type ProviderSettings = typeof providerSettingsTable.$inferSelect;
