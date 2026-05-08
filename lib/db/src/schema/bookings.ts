import { pgTable, serial, integer, text, real, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { providersTable } from "./providers";
import { usersTable } from "./users";
import { servicesTable, resourcesTable } from "./services";
import { adminUsersTable } from "./admin-users";

export const bookingStatusEnum = pgEnum("booking_status", ["upcoming", "completed", "cancelled", "no_show", "delayed"]);
export const noShowTypeEnum = pgEnum("no_show_type", ["late", "absent"]);

export const bookingsTable = pgTable("bookings", {
  id: serial("id").primaryKey(),
  providerId: integer("provider_id").notNull().references(() => providersTable.id),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  serviceId: integer("service_id").notNull().references(() => servicesTable.id),
  resourceId: integer("resource_id").references(() => resourcesTable.id),
  slotTime: timestamp("slot_time").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  status: bookingStatusEnum("status").notNull().default("upcoming"),
  noShowType: noShowTypeEnum("no_show_type"),
  platformFee: real("platform_fee").notNull().default(0),
  refundAmount: real("refund_amount"),
  compensationAmount: real("compensation_amount"),
  cancelledAt: timestamp("cancelled_at"),
  actualDurationMinutes: integer("actual_duration_minutes"),
  modifyNote: text("modify_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBookingSchema = createInsertSchema(bookingsTable).omit({ id: true, createdAt: true });
export type InsertBooking = z.infer<typeof insertBookingSchema>;
export type Booking = typeof bookingsTable.$inferSelect;

export const walkinStatusEnum = pgEnum("walkin_status", ["in_progress", "completed", "cancelled"]);

export const walkinsTable = pgTable("walkins", {
  id: serial("id").primaryKey(),
  providerId: integer("provider_id").notNull().references(() => providersTable.id),
  serviceId: integer("service_id").notNull().references(() => servicesTable.id),
  resourceId: integer("resource_id").references(() => resourcesTable.id),
  customerName: text("customer_name"),
  startTime: timestamp("start_time").notNull(),
  estimatedEndTime: timestamp("estimated_end_time").notNull(),
  status: walkinStatusEnum("status").notNull().default("in_progress"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWalkinSchema = createInsertSchema(walkinsTable).omit({ id: true, createdAt: true });
export type InsertWalkin = z.infer<typeof insertWalkinSchema>;
export type Walkin = typeof walkinsTable.$inferSelect;

export const slotBlocksTable = pgTable("slot_blocks", {
  id: serial("id").primaryKey(),
  providerId: integer("provider_id").notNull().references(() => providersTable.id),
  resourceId: integer("resource_id").references(() => resourcesTable.id),
  date: text("date").notNull(),
  startTime: text("start_time"),
  endTime: text("end_time"),
  reason: text("reason"),
  isFullDay: integer("is_full_day").notNull().default(0),
  type: text("type").notNull().default("manual"),
  walkinId: integer("walkin_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const disputeStatusEnum = pgEnum("dispute_status", ["open", "resolved", "rejected"]);

export const disputesTable = pgTable("disputes", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").notNull().references(() => bookingsTable.id),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  userClaim: text("user_claim").notNull(),
  status: disputeStatusEnum("status").notNull().default("open"),
  resolution: text("resolution"),
  resolvedBy: integer("resolved_by").references(() => adminUsersTable.id),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Dispute = typeof disputesTable.$inferSelect;
