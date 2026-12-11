import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import type { HttpError } from '../shared/errors/htttp-error.js';

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const error = err as HttpError;

  let status = error.status || 500;
  let message = error.message || 'Internal Server Error';

  if (error instanceof ZodError) {
    status = 400;
    message = error.issues[0]?.message || 'Invalid request payload';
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
