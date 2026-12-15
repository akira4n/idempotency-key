import express from 'express';
import errorHandler from './middlewares/error.middleware.js';

const app = express();

app.use(express.json());

import paymentsRoutes from './modules/payments/payments.routes.js';

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Service is healthy.',
  });
});

app.use('/api/payments', paymentsRoutes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found.',
  });
});

app.use(errorHandler);

export default app;
