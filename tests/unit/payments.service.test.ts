import { describe, expect, it, vi } from 'vitest';
import type { HttpError } from '../../src/shared/errors/http-error.js';

const { fakeTx, transactionMock } = vi.hoisted(() => {
  const tx = { __isTx: true };
  const txMock = vi.fn(async (callback: (tx: unknown) => Promise<unknown>) =>
    callback(tx),
  );
  return { fakeTx: tx, transactionMock: txMock };
});

vi.mock('../../src/infrastructure/database/index.js', () => ({
  db: {
    transaction: transactionMock,
  },
}));

vi.mock('../../src/modules/payments/payments.repository.js', () => ({
  paymentsRepository: {
    create: vi.fn(),
    findById: vi.fn(),
  },
}));

vi.mock('../../src/modules/idempotency/idempotency.service.js', () => ({
  idempotencyService: {
    generateRequestHash: vi.fn(),
    validateKey: vi.fn(),
    saveRecord: vi.fn(),
    cleanupExpiredKeys: vi.fn(),
  },
}));

import { paymentsRepository } from '../../src/modules/payments/payments.repository.js';
import { idempotencyService } from '../../src/modules/idempotency/idempotency.service.js';
import { paymentService } from '../../src/modules/payments/payments.service.js';

const mockedPaymentsRepo = vi.mocked(paymentsRepository);
const mockedIdempotencyService = vi.mocked(idempotencyService);

describe('paymentService', () => {
  const payload = { amount: 100000, currency: 'IDR' };
  const createdPayment = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    amount: 100000,
    currency: 'IDR',
    status: 'completed' as const,
    createdAt: new Date('2026-12-21T10:00:00.000Z'),
    updatedAt: new Date('2026-12-21T10:00:00.000Z'),
  };

  describe('createPayment', () => {
    it('returns replayed response without starting a transaction when key already exists', async () => {
      const replayed = {
        status: 201,
        body: {
          success: true,
          message: 'Payment created successfully.',
          data: createdPayment,
        },
      };

      mockedIdempotencyService.generateRequestHash.mockReturnValue('hash-abc');
      mockedIdempotencyService.validateKey.mockResolvedValue(replayed);

      const result = await paymentService.createPayment('idem-key-1', payload);

      expect(result).toEqual(replayed);
      expect(mockedIdempotencyService.generateRequestHash).toHaveBeenCalledWith(payload);
      expect(mockedIdempotencyService.validateKey).toHaveBeenCalledWith(
        'idem-key-1',
        'hash-abc',
      );
      expect(transactionMock).not.toHaveBeenCalled();
      expect(mockedPaymentsRepo.create).not.toHaveBeenCalled();
      expect(mockedIdempotencyService.saveRecord).not.toHaveBeenCalled();
    });

    it('creates payment and saves idempotency record inside a single transaction', async () => {
      mockedIdempotencyService.generateRequestHash.mockReturnValue('hash-abc');
      mockedIdempotencyService.validateKey.mockResolvedValue(null);
      mockedPaymentsRepo.create.mockResolvedValue(createdPayment);
      mockedIdempotencyService.saveRecord.mockResolvedValue({} as never);

      const result = await paymentService.createPayment('idem-key-1', payload);

      const expectedBody = {
        success: true,
        message: 'Payment created successfully.',
        data: createdPayment,
      };

      expect(result).toEqual({
        status: 201,
        body: expectedBody,
      });
      expect(transactionMock).toHaveBeenCalledTimes(1);
      expect(mockedPaymentsRepo.create).toHaveBeenCalledWith(
        { ...payload, status: 'completed' },
        fakeTx,
      );
      expect(mockedIdempotencyService.saveRecord).toHaveBeenCalledWith({
        key: 'idem-key-1',
        requestHash: 'hash-abc',
        responseStatus: 201,
        responseBody: expectedBody,
        paymentId: createdPayment.id,
        executor: fakeTx,
      });
    });

    it('throws 500 and skips saveRecord if payment creation returns undefined', async () => {
      mockedIdempotencyService.generateRequestHash.mockReturnValue('hash-abc');
      mockedIdempotencyService.validateKey.mockResolvedValue(null);
      mockedPaymentsRepo.create.mockResolvedValue(undefined);

      await expect(
        paymentService.createPayment('idem-key-1', payload),
      ).rejects.toMatchObject({
        message: 'Failed to create payment.',
        status: 500,
      });

      expect(mockedIdempotencyService.saveRecord).not.toHaveBeenCalled();
    });

    it('propagates 409 conflict error from validateKey without starting a transaction', async () => {
      const conflictError: HttpError = new Error(
        'Idempotency key already used with a different request payload.',
      );
      conflictError.status = 409;

      mockedIdempotencyService.generateRequestHash.mockReturnValue('hash-abc');
      mockedIdempotencyService.validateKey.mockRejectedValue(conflictError);

      await expect(
        paymentService.createPayment('idem-key-1', payload),
      ).rejects.toMatchObject({
        message: 'Idempotency key already used with a different request payload.',
        status: 409,
      });

      expect(transactionMock).not.toHaveBeenCalled();
    });
  });

  describe('getPaymentById', () => {
    it('returns the payment when found', async () => {
      mockedPaymentsRepo.findById.mockResolvedValue(createdPayment);

      const result = await paymentService.getPaymentById(createdPayment.id);

      expect(result).toEqual(createdPayment);
      expect(mockedPaymentsRepo.findById).toHaveBeenCalledWith(createdPayment.id);
    });

    it('throws 404 when payment is not found', async () => {
      mockedPaymentsRepo.findById.mockResolvedValue(null);

      await expect(
        paymentService.getPaymentById('550e8400-e29b-41d4-a716-446655440000'),
      ).rejects.toMatchObject({
        message: 'Payment not found.',
        status: 404,
      });
    });
  });
});
