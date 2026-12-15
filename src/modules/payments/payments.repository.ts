import {
  db,
  type DatabaseExecutor,
} from '../../infrastructure/database/index.js';
import { eq } from 'drizzle-orm';
import { payments } from '../../infrastructure/database/schema/payment.schema.js';

type NewPayment = typeof payments.$inferInsert;

const create = async (data: NewPayment, executor: DatabaseExecutor = db) => {
  const [record] = await executor.insert(payments).values(data).returning();

  return record;
};

const findById = async (id: string, executor: DatabaseExecutor = db) => {
  const [record] = await executor
    .select()
    .from(payments)
    .where(eq(payments.id, id))
    .limit(1);

  return record ?? null;
};

export const paymentsRepository = {
  create,
  findById,
};
