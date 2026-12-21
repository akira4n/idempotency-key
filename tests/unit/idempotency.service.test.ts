import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseExecutor } from '../../src/infrastructure/database/index.js';

vi.mock('../../src/infrastructure/database/index.js', () => ({
  db: {},
}));

vi.mock('../../src/modules/idempotency/idempotency.repository.js', () => ({
  idempotencyRepository: {
    findByKey: vi.fn(),
    create: vi.fn(),
    deleteExpired: vi.fn(),
  },
}));

import { idempotencyRepository } from '../../src/modules/idempotency/idempotency.repository.js';
import { idempotencyService } from '../../src/modules/idempotency/idempotency.service.js';

const mockedRepo = vi.mocked(idempotencyRepository);

describe('idempotencyService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('generateRequestHash', () => {
    it('returns a 64-character SHA-256 hex digest', () => {
      const hash = idempotencyService.generateRequestHash({
        amount: 50000,
        currency: 'IDR',
      });

      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('produces the same hash regardless of object key order', () => {
      const hashA = idempotencyService.generateRequestHash({
        amount: 50000,
        currency: 'IDR',
      });
      const hashB = idempotencyService.generateRequestHash({
        currency: 'IDR',
        amount: 50000,
      });

      expect(hashA).toBe(hashB);
    });

    it('produces different hashes for different payloads', () => {
      const hashA = idempotencyService.generateRequestHash({
        amount: 50000,
        currency: 'IDR',
      });
      const hashB = idempotencyService.generateRequestHash({
        amount: 75000,
        currency: 'IDR',
      });

      expect(hashA).not.toBe(hashB);
    });

    it('throws a 500 HttpError when payload cannot be canonicalized', () => {
      expect(() => idempotencyService.generateRequestHash(undefined)).toThrowError(
        expect.objectContaining({
          message: 'Failed to canonicalize request payload.',
          status: 500,
        }),
      );
    });
  });

  describe('validateKey', () => {
    const baseRecord = {
      id: 'rec-1',
      key: 'idem-key-1',
      requestHash: 'hash-123',
      responseStatus: 201,
      responseBody: { success: true, data: { id: 'pay-1' } },
      paymentId: 'pay-1',
      createdAt: new Date('2026-12-20T00:00:00.000Z'),
      expiresAt: new Date('2026-12-22T00:00:00.000Z'),
    };

    it('returns null when key does not exist', async () => {
      mockedRepo.findByKey.mockResolvedValue(null);

      const result = await idempotencyService.validateKey('missing-key', 'hash-123');

      expect(result).toBeNull();
      expect(mockedRepo.findByKey).toHaveBeenCalledWith('missing-key', undefined);
    });

    it('deletes expired keys and returns null when record is expired', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-21T10:00:00.000Z'));

      const fakeExecutor = {} as DatabaseExecutor;
      mockedRepo.findByKey.mockResolvedValue({
        ...baseRecord,
        expiresAt: new Date('2026-12-21T09:59:59.000Z'),
      });

      const result = await idempotencyService.validateKey(
        'idem-key-1',
        'hash-123',
        fakeExecutor,
      );

      expect(result).toBeNull();
      expect(mockedRepo.findByKey).toHaveBeenCalledWith('idem-key-1', fakeExecutor);
      expect(mockedRepo.deleteExpired).toHaveBeenCalledWith(fakeExecutor);
    });

    it('throws 409 when key is reused with a different request hash', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-21T10:00:00.000Z'));

      mockedRepo.findByKey.mockResolvedValue(baseRecord);

      await expect(
        idempotencyService.validateKey('idem-key-1', 'different-hash'),
      ).rejects.toMatchObject({
        message: 'Idempotency key already used with a different request payload.',
        status: 409,
      });
    });

    it('throws 409 when record is still being processed (null response)', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-21T10:00:00.000Z'));

      mockedRepo.findByKey.mockResolvedValue({
        ...baseRecord,
        responseStatus: null,
        responseBody: null,
      });

      await expect(
        idempotencyService.validateKey('idem-key-1', 'hash-123'),
      ).rejects.toMatchObject({
        message: 'Request with this idempotency key is already being processed.',
        status: 409,
      });
    });

    it('returns stored status and body when key is valid and completed', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-21T10:00:00.000Z'));

      mockedRepo.findByKey.mockResolvedValue(baseRecord);

      const result = await idempotencyService.validateKey('idem-key-1', 'hash-123');

      expect(result).toEqual({
        status: 201,
        body: baseRecord.responseBody,
      });
    });
  });

  describe('saveRecord', () => {
    it('creates an idempotency record with expiresAt set to +24 hours', async () => {
      vi.useFakeTimers();
      const now = new Date('2026-12-21T10:00:00.000Z');
      vi.setSystemTime(now);

      const fakeExecutor = {} as DatabaseExecutor;
      const expectedExpiresAt = new Date('2026-12-22T10:00:00.000Z');
      const createdRecord = {
        id: 'rec-1',
        key: 'idem-key-1',
        requestHash: 'hash-123',
        responseStatus: 201,
        responseBody: { success: true },
        paymentId: 'pay-1',
        createdAt: now,
        expiresAt: expectedExpiresAt,
      };

      mockedRepo.create.mockResolvedValue(createdRecord);

      const result = await idempotencyService.saveRecord({
        key: 'idem-key-1',
        requestHash: 'hash-123',
        responseStatus: 201,
        responseBody: { success: true },
        paymentId: 'pay-1',
        executor: fakeExecutor,
      });

      expect(result).toEqual(createdRecord);
      expect(mockedRepo.create).toHaveBeenCalledWith(
        {
          key: 'idem-key-1',
          requestHash: 'hash-123',
          responseStatus: 201,
          responseBody: { success: true },
          paymentId: 'pay-1',
          expiresAt: expectedExpiresAt,
        },
        fakeExecutor,
      );
    });

    it('throws 500 when repository returns undefined', async () => {
      mockedRepo.create.mockResolvedValue(undefined);

      await expect(
        idempotencyService.saveRecord({
          key: 'idem-key-1',
          requestHash: 'hash-123',
          responseStatus: 201,
          responseBody: { success: true },
          paymentId: 'pay-1',
        }),
      ).rejects.toMatchObject({
        message: 'Failed to save idempotency record.',
        status: 500,
      });
    });
  });

  describe('cleanupExpiredKeys', () => {
    it('delegates cleanup to idempotencyRepository.deleteExpired', async () => {
      mockedRepo.deleteExpired.mockResolvedValue(undefined as never);

      await idempotencyService.cleanupExpiredKeys();

      expect(mockedRepo.deleteExpired).toHaveBeenCalledTimes(1);
    });
  });
});
