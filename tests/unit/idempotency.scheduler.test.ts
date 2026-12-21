import { describe, expect, it, vi } from 'vitest';

const { scheduleMock } = vi.hoisted(() => ({
  scheduleMock: vi.fn(),
}));

vi.mock('node-cron', () => ({
  default: {
    schedule: scheduleMock,
  },
}));

vi.mock('../../src/modules/idempotency/idempotency.service.js', () => ({
  idempotencyService: {
    cleanupExpiredKeys: vi.fn(),
  },
}));

import { idempotencyService } from '../../src/modules/idempotency/idempotency.service.js';
import { startIdempotencyCleanupJob } from '../../src/infrastructure/scheduler/idempotency.scheduler.js';

const mockedIdempotencyService = vi.mocked(idempotencyService);

describe('startIdempotencyCleanupJob', () => {
  it('registers an hourly cron schedule and runs cleanupExpiredKeys on tick', async () => {
    const fakeTask = { stop: vi.fn() };
    scheduleMock.mockReturnValue(fakeTask);
    mockedIdempotencyService.cleanupExpiredKeys.mockResolvedValue(undefined);
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const task = startIdempotencyCleanupJob();

    expect(task).toBe(fakeTask);
    expect(scheduleMock).toHaveBeenCalledWith('0 * * * *', expect.any(Function));

    const scheduledCallback = scheduleMock.mock.calls[0]?.[1] as () => Promise<void>;
    await scheduledCallback();

    expect(mockedIdempotencyService.cleanupExpiredKeys).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledWith(
      '[Cron] Expired idempotency keys cleaned up',
    );
  });

  it('catches and logs errors when cleanupExpiredKeys fails', async () => {
    const failure = new Error('Database connection lost');
    scheduleMock.mockReturnValue({ stop: vi.fn() });
    mockedIdempotencyService.cleanupExpiredKeys.mockRejectedValue(failure);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    startIdempotencyCleanupJob();

    const scheduledCallback = scheduleMock.mock.calls[0]?.[1] as () => Promise<void>;
    await expect(scheduledCallback()).resolves.toBeUndefined();

    expect(errorSpy).toHaveBeenCalledWith(
      '[Cron] Failed to cleanup idempotency keys:',
      failure,
    );
  });
});
