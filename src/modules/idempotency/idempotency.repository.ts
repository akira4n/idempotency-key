import { eq, lte } from 'drizzle-orm';
import {
  db,
  type DatabaseExecutor,
} from '../../infrastructure/database/index.js';
import { idempotencyKeys } from '../../infrastructure/database/schema/idempotency.schema.js';

type NewIdempotencyKey = typeof idempotencyKeys.$inferInsert;

const findByKey = async (key: string, executor: DatabaseExecutor = db) => {
  const [record] = await executor
    .select()
    .from(idempotencyKeys)
    .where(eq(idempotencyKeys.key, key))
    .limit(1);

  return record ?? null;
};

const create = async (
  data: NewIdempotencyKey,
  executor: DatabaseExecutor = db,
) => {
  const [record] = await executor
    .insert(idempotencyKeys)
    .values(data)
    .returning();

  return record;
};

const deleteExpired = async (executor: DatabaseExecutor = db) => {
  return executor
    .delete(idempotencyKeys)
    .where(lte(idempotencyKeys.expiresAt, new Date()));
};

export const idempotencyRepository = {
  findByKey,
  create,
  deleteExpired,
};
