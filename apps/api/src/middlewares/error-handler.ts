import type { ErrorRequestHandler } from 'express';
import { HttpError } from '../utils/http-error.js';

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const status = err instanceof HttpError ? err.status : 500;

  if (status >= 500) {
    console.error(`[${req.id}] ${req.method} ${req.originalUrl}`, err);
  }

  res.status(status).json({
    error: {
      message: status >= 500 ? 'Erro interno do servidor' : (err as Error).message,
      requestId: req.id,
    },
  });
};
