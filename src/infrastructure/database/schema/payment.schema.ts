
import {
  pgTable,
  pgEnum,
  uuid,
  bigint,
  varchar,
  timestamp,
} from "drizzle-orm/pg-core";

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "completed",
  "failed",
]);

export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),

  amount: bigint("amount", { mode: "number" }).notNull(),

  currency: varchar("currency", { length: 3 }).notNull(),

  status: paymentStatusEnum("status")
    .notNull()
    .default("pending"),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
