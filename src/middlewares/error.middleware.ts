import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message || 'Internal Server Error';

  if (err instanceof ZodError) {
    status = 400;
    message = err.issues[0]?.message || 'Invalid request payload';
  }

  if (status >= 500) {
    message = 'Internal Server Error';
  }

  res.status(status).json({
    success: false,
    message,
  });
};

export default errorHandler;
