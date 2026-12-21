import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/modules/payments/payments.service.js', () => ({
  paymentService: {
    createPayment: vi.fn(),
    getPaymentById: vi.fn(),
  },
}));

import { paymentService } from '../../src/modules/payments/payments.service.js';
import { paymentsController } from '../../src/modules/payments/payments.controller.js';

const mockedPaymentService = vi.mocked(paymentService);

const createMockResponse = () => {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
};

describe('paymentsController', () => {
  describe('createPayment', () => {
    it('throws 400 when Idempotency-Key header is missing', async () => {
      const req = {
        header: vi.fn().mockReturnValue(undefined),
        body: { amount: 50000, currency: 'IDR' },
      } as unknown as Request;
      const res = createMockResponse();
      const next = vi.fn() as unknown as NextFunction;

      await expect(
        paymentsController.createPayment(req, res, next),
      ).rejects.toMatchObject({
        message: 'Idempotency-Key header is not valid.',
        status: 400,
      });

      expect(mockedPaymentService.createPayment).not.toHaveBeenCalled();
    });

    it('throws 400 when Idempotency-Key header is whitespace or exceeds 255 characters', async () => {
      const res = createMockResponse();
      const next = vi.fn() as unknown as NextFunction;

      const reqWhitespace = {
        header: vi.fn().mockReturnValue('   '),
        body: { amount: 50000, currency: 'IDR' },
      } as unknown as Request;

      await expect(
        paymentsController.createPayment(reqWhitespace, res, next),
      ).rejects.toMatchObject({ status: 400 });

      const reqTooLong = {
        header: vi.fn().mockReturnValue('a'.repeat(256)),
        body: { amount: 50000, currency: 'IDR' },
      } as unknown as Request;

      await expect(
        paymentsController.createPayment(reqTooLong, res, next),
      ).rejects.toMatchObject({ status: 400 });
    });

    it('calls paymentService.createPayment with trimmed key and returns status and body', async () => {
      const serviceResult = {
        status: 201,
        body: {
          success: true,
          message: 'Payment created successfully.',
          data: { id: 'pay-1', amount: 50000, currency: 'IDR', status: 'completed' },
        },
      };
      mockedPaymentService.createPayment.mockResolvedValue(serviceResult);

      const req = {
        header: vi.fn().mockReturnValue('  idem-key-123  '),
        body: { amount: 50000, currency: 'IDR' },
      } as unknown as Request;
      const res = createMockResponse();
      const next = vi.fn() as unknown as NextFunction;

      await paymentsController.createPayment(req, res, next);

      expect(mockedPaymentService.createPayment).toHaveBeenCalledWith(
        'idem-key-123',
        { amount: 50000, currency: 'IDR' },
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(serviceResult.body);
      expect(next).not.toHaveBeenCalled();
    });

    it('forwards service errors to next()', async () => {
      const serviceError = new Error('Conflict');
      mockedPaymentService.createPayment.mockRejectedValue(serviceError);

      const req = {
        header: vi.fn().mockReturnValue('idem-key-123'),
        body: { amount: 50000, currency: 'IDR' },
      } as unknown as Request;
      const res = createMockResponse();
      const next = vi.fn() as unknown as NextFunction;

      await paymentsController.createPayment(req, res, next);

      expect(next).toHaveBeenCalledWith(serviceError);
    });
  });

  describe('getPaymentById', () => {
    it('returns 200 with payment data when found', async () => {
      const payment = {
        id: '550e8400-e29b-41d4-a716-446655440000',
        amount: 50000,
        currency: 'IDR',
        status: 'completed' as const,
        createdAt: new Date('2026-12-21T10:00:00.000Z'),
        updatedAt: new Date('2026-12-21T10:00:00.000Z'),
      };
      mockedPaymentService.getPaymentById.mockResolvedValue(payment);

      const req = {
        params: { id: payment.id },
      } as unknown as Request;
      const res = createMockResponse();
      const next = vi.fn() as unknown as NextFunction;

      await paymentsController.getPaymentById(req, res, next);

      expect(mockedPaymentService.getPaymentById).toHaveBeenCalledWith(payment.id);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Payment retrieved successfully.',
        data: payment,
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('forwards service errors to next()', async () => {
      const notFoundError = new Error('Payment not found.');
      mockedPaymentService.getPaymentById.mockRejectedValue(notFoundError);

      const req = {
        params: { id: '550e8400-e29b-41d4-a716-446655440000' },
      } as unknown as Request;
      const res = createMockResponse();
      const next = vi.fn() as unknown as NextFunction;

      await paymentsController.getPaymentById(req, res, next);

      expect(next).toHaveBeenCalledWith(notFoundError);
    });
  });
});
