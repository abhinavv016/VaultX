import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import type { ApiErrorResponse } from '../types/api.types.js';
import { AppError } from '../utils/AppError.js';

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
};

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const isAppError = err instanceof AppError;
  const statusCode = isAppError ? err.statusCode : 500;
  const code = isAppError ? err.code : 'INTERNAL_SERVER_ERROR';
  const message =
    isAppError || env.nodeEnv !== 'production' ? err.message : 'An unexpected error occurred';

  if (env.nodeEnv === 'development' && !isAppError) {
    console.error('[ErrorHandler]', err);
  }

  const payload: ApiErrorResponse = {
    success: false,
    message,
    code,
    timestamp: new Date().toISOString(),
  };

  res.status(statusCode).json(payload);
};
