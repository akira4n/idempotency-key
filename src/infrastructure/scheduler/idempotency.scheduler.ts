import cron from 'node-cron';
import { idempotencyService } from '../../modules/idempotency/idempotency.service.js';

export const startIdempotencyCleanupJob = () => {
  return cron.schedule('0 * * * *', async () => {
    try {
      await idempotencyService.cleanupExpiredKeys();
      console.log('[Cron] Expired idempotency keys cleaned up');
    } catch (error) {
      console.error('[Cron] Failed to cleanup idempotency keys:', error);
    }
  });
};
