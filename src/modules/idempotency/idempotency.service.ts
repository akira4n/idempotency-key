import { createHash } from 'node:crypto';
import stableStringify from 'json-stable-stringify';
import { type DatabaseExecutor } from '../../infrastructure/database/index.js';
import type { HttpError } from '../../shared/errors/http-error.js';
import { idempotencyRepository } from './idempotency.repository.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const generateRequestHash = (payload: unknown): string => {
  const canonicalPayload = stableStringify(payload);

  if (canonicalPayload === undefined) {
    const error: HttpError = new Error(
      'Failed to canonicalize request payload.',
    );
    error.status = 500;
    throw error;
  }

  return createHash('sha256').update(canonicalPayload).digest('hex');
};

const validateKey = async (
  key: string,
  requestHash: string,
  executor?: DatabaseExecutor,
) => {
  const existing = await idempotencyRepository.findByKey(key, executor);

  if (!existing) {
    return null;
  }

  if (existing.expiresAt <= new Date()) {
    await idempotencyRepository.deleteExpired(executor);
    return null;
  }

  if (existing.requestHash !== requestHash) {
    const error: HttpError = new Error(
      'Idempotency key already used with a different request payload.',
    );
    error.status = 409;
    throw error;
  }

  if (existing.responseStatus === null || existing.responseBody === null) {
    const error: HttpError = new Error(
      'Request with this idempotency key is already being processed.',
    );
    error.status = 409;
    throw error;
  }

  return {
    status: existing.responseStatus,
    body: existing.responseBody,
  };
};

type SaveRecordParams = {
  key: string;
  requestHash: string;
  responseStatus: number;
  responseBody: unknown;
  paymentId: string;
  executor?: DatabaseExecutor | undefined;
};

const saveRecord = async ({
  key,
  requestHash,
  responseStatus,
  responseBody,
  paymentId,
  executor,
}: SaveRecordParams) => {
  const expiresAt = new Date(Date.now() + ONE_DAY_MS);

  const record = await idempotencyRepository.create(
    {
      key,
      requestHash,
      responseStatus,
      responseBody,
      paymentId,
      expiresAt,
    },
    executor,
  );

  if (!record) {
    const error: HttpError = new Error('Failed to save idempotency record.');
    error.status = 500;
    throw error;
  }

  return record;
};

const cleanupExpiredKeys = async () => {
  await idempotencyRepository.deleteExpired();
};

export const idempotencyService = {
  generateRequestHash,
  validateKey,
  saveRecord,
  cleanupExpiredKeys,
};
