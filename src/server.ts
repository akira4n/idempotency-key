import app from './app.js';
import { env } from './config/env.js';
import { pool } from './infrastructure/database/index.js';
import { startIdempotencyCleanupJob } from './infrastructure/scheduler/idempotency.scheduler.js';

const cleanupTask = startIdempotencyCleanupJob();

const server = app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT} in ${env.NODE_ENV}`);
});

const shutdown = () => {
  cleanupTask.stop();
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
