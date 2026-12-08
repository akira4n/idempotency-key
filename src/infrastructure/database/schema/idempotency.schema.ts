
import {
  pgTable,
  uuid,
  varchar,
  integer,
  jsonb,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

import { payments } from "./payment.schema.js";

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    key: varchar("key", { length: 255 }).notNull(),

    requestHash: varchar("request_hash", {
      length: 64,
    }).notNull(),

    responseStatus: integer("response_status"),

    responseBody: jsonb("response_body"),

    paymentId: uuid("payment_id").references(
      () => payments.id,
      { onDelete: "set null" },
    ),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    expiresAt: timestamp("expires_at", {
      withTimezone: true,
    }).notNull(),
  },
  (table) => [
    uniqueIndex("idempotency_keys_key_unique").on(table.key),
    index("idempotency_keys_expires_at_idx").on(table.expiresAt),
  ],
);
