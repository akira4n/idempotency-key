import { z } from 'zod';

export const createPaymentSchema = z.object({
  currency: z
    .string({ error: 'Currency must be a string.' })
    .trim()
    .length(3, { error: 'Currency must be 3 letters.' })
    .toUpperCase(),
  amount: z
    .number({ error: 'Amount must be a number.' })
    .int({ error: 'Amount must be an integer.' })
    .positive({ error: 'Amount must be a positive number.' }),
});

export type CreatePaymentPayload = z.infer<typeof createPaymentSchema>;

export const paymentIdParamSchema = z.object({
  id: z.uuid({ error: 'Invalid payment id.' }),
});

export type PaymentIdParams = z.infer<typeof paymentIdParamSchema>;
