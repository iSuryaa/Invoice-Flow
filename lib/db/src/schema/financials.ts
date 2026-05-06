import { pgTable, serial, integer, real, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { providersTable } from "./providers";
import { usersTable } from "./users";
import { bookingsTable } from "./bookings";

export const transactionTypeEnum = pgEnum("transaction_type", ["platform_fee", "refund", "compensation"]);
export const transactionStatusEnum = pgEnum("transaction_status", ["completed", "pending", "failed"]);

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").references(() => bookingsTable.id),
  userId: integer("user_id").references(() => usersTable.id),
  providerId: integer("provider_id").references(() => providersTable.id),
  type: transactionTypeEnum("type").notNull(),
  amount: real("amount").notNull(),
  status: transactionStatusEnum("status").notNull().default("completed"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Transaction = typeof transactionsTable.$inferSelect;

export const platformFeesTable = pgTable("platform_fees", {
  id: serial("id").primaryKey(),
  category: text("category"),
  providerId: integer("provider_id").references(() => providersTable.id),
  feeAmount: real("fee_amount").notNull(),
  isDefault: integer("is_default").notNull().default(0),
});

export type PlatformFee = typeof platformFeesTable.$inferSelect;
