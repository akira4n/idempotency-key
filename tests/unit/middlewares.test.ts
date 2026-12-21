import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { z, ZodError } from 'zod';
import errorHandler from '../../src/middlewares/error.middleware.js';
import { validate } from '../../src/middlewares/validate.middleware.js';
import type { HttpError } from '../../src/shared/errors/http-error.js';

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

describe('validate middleware', () => {
  const bodySchema = z.object({
    currency: z.string().trim().toUpperCase(),
    amount: z.number().int().positive(),
  });

  const paramsSchema = z.object({
    id: z.uuid({ error: 'Invalid payment id.' }),
  });

  it('parses and replaces req.body and calls next() on valid payload', () => {
    const req = {
      body: { currency: ' idr ', amount: 50000 },
    } as unknown as Request;
    const res = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    validate(bodySchema, 'body')(req, res, next);

    expect(req.body).toEqual({ currency: 'IDR', amount: 50000 });
    expect(next).toHaveBeenCalledWith();
  });

  it('validates req.params when target is params', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    const req = {
      params: { id },
    } as unknown as Request;
    const res = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    validate(paramsSchema, 'params')(req, res, next);

    expect(req.params).toEqual({ id });
    expect(next).toHaveBeenCalledWith();
  });

  it('passes ZodError to next() when validation fails', () => {
    const req = {
      body: { currency: 'IDR', amount: -10 },
    } as unknown as Request;
    const res = createMockResponse();
    const next = vi.fn();

    validate(bodySchema, 'body')(req, res, next as unknown as NextFunction);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0]?.[0]).toBeInstanceOf(ZodError);
  });
});

describe('errorHandler middleware', () => {
  const req = {} as Request;
  const next = vi.fn() as unknown as NextFunction;

  it('maps ZodError to 400 with the first validation issue message', () => {
    const schema = z.object({
      amount: z.number({ error: 'Amount must be a number.' }),
    });
    const parsed = schema.safeParse({ amount: 'invalid' });
    if (parsed.success) throw new Error('Expected validation to fail');

    const res = createMockResponse();

    errorHandler(parsed.error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Amount must be a number.',
    });
  });

  it('preserves status and message for 4xx HttpError', () => {
    const err: HttpError = new Error('Payment not found.');
    err.status = 404;
    const res = createMockResponse();

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Payment not found.',
    });
  });

  it('masks internal error details for 5xx errors and errors without status', () => {
    const dbError = new Error('FATAL: password authentication failed');
    const res = createMockResponse();

    errorHandler(dbError, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Internal Server Error',
    });
  });
});
