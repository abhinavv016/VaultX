import type { Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service.js';
import type { ApiResponse, HealthStatus } from '../types/api.types.js';

export const checkHealth = (_req: Request, res: Response): void => {
  const health = getHealthStatus();

  const response: ApiResponse<HealthStatus> = {
    success: true,
    message: 'VaultX backend service is healthy',
    data: health,
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(response);
};
