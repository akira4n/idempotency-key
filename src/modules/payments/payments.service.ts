import { paymentsRepository } from './payments.repository.js';
import { idempotencyService } from '../idempotency/idempotency.service.js';
import { db } from '../../infrastructure/database/index.js';
import { type CreatePaymentPayload } from './payments.validation.js';
import type { HttpError } from '../../shared/errors/http-error.js';

const createPayment = async (key: string, payload: CreatePaymentPayload) => {
  const requestHash = idempotencyService.generateRequestHash(payload);

  const checkKey = await idempotencyService.validateKey(key, requestHash);

  if (checkKey) {
    return {
      status: checkKey.status,
      body: checkKey.body,
    };
  }

  const result = await db.transaction(async (tx) => {
    const payment = await paymentsRepository.create(
      { ...payload, status: 'completed' },
      tx,
    );

    if (!payment) {
      const error: HttpError = new Error('Failed to create payment.');
      error.status = 500;
      throw error;
    }

    const responseBody = {
      success: true,
      message: 'Payment created successfully.',
      data: payment,
    };

    await idempotencyService.saveRecord({
      key,
      requestHash,
      responseStatus: 201,
      responseBody,
      paymentId: payment.id,
      executor: tx,
    });

    return {
      status: 201,
      body: responseBody,
    };
  });

  return result;
};

const getPaymentById = async (id: string) => {
  const payment = await paymentsRepository.findById(id);

  if (!payment) {
    const error: HttpError = new Error('Payment not found.');
    error.status = 404;
    throw error;
  }

  return payment;
};

export const paymentService = {
  createPayment,
  getPaymentById,
};
