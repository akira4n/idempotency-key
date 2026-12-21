import { describe, expect, it } from 'vitest';
import {
  createPaymentSchema,
  paymentIdParamSchema,
} from '../../src/modules/payments/payments.validation.js';

describe('payments validation schemas', () => {
  describe('createPaymentSchema', () => {
    it('accepts valid payload and trims/uppercases currency', () => {
      const parsed = createPaymentSchema.parse({
        currency: ' idr ',
        amount: 50000,
      });

      expect(parsed).toEqual({
        currency: 'IDR',
        amount: 50000,
      });
    });

    it('rejects currency that is not 3 letters', () => {
      expect(() =>
        createPaymentSchema.parse({ currency: '', amount: 50000 }),
      ).toThrow('Currency must be 3 letters.');

      expect(() =>
        createPaymentSchema.parse({ currency: 'ID', amount: 50000 }),
      ).toThrow('Currency must be 3 letters.');

      expect(() =>
        createPaymentSchema.parse({ currency: 'IDRR', amount: 50000 }),
      ).toThrow('Currency must be 3 letters.');
    });

    it('rejects non-integer, zero, negative, or non-number amount', () => {
      expect(() =>
        createPaymentSchema.parse({ currency: 'IDR', amount: 100.5 }),
      ).toThrow('Amount must be an integer.');

      expect(() =>
        createPaymentSchema.parse({ currency: 'IDR', amount: 0 }),
      ).toThrow('Amount must be a positive number.');

      expect(() =>
        createPaymentSchema.parse({ currency: 'IDR', amount: -500 }),
      ).toThrow('Amount must be a positive number.');

      expect(() =>
        createPaymentSchema.parse({ currency: 'IDR', amount: '50000' }),
      ).toThrow('Amount must be a number.');
    });
  });

  describe('paymentIdParamSchema', () => {
    it('accepts a valid UUID', () => {
      const id = '550e8400-e29b-41d4-a716-446655440000';
      expect(paymentIdParamSchema.parse({ id })).toEqual({ id });
    });

    it('rejects an invalid UUID', () => {
      expect(() =>
        paymentIdParamSchema.parse({ id: 'not-a-uuid' }),
      ).toThrow('Invalid payment id.');
    });
  });
});
