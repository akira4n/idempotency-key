import type { HttpError } from '../../shared/errors/http-error.js';
import { paymentService } from './payments.service.js';
import type { NextFunction, Request, Response } from 'express';
import type {
  CreatePaymentPayload,
  PaymentIdParams,
} from './payments.validation.js';

const createPayment = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const idempotencyKey = req.header('Idempotency-Key')?.trim();

  if (!idempotencyKey || idempotencyKey.length > 255) {
    const error: HttpError = new Error('Idempotency-Key header is not valid.');
    error.status = 400;
    throw error;
  }

  try {
    const result = await paymentService.createPayment(idempotencyKey, {
      ...(req.body as CreatePaymentPayload),
    });

    res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
};

const getPaymentById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { id } = req.params as PaymentIdParams;

  try {
    const result = await paymentService.getPaymentById(id);

    res.status(200).json({
      success: true,
      message: 'Payment retrieved successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const paymentsController = {
  createPayment,
  getPaymentById,
};
