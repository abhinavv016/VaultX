import { env } from '../config/env.js';
import type { HealthStatus } from '../types/api.types.js';

export const getHealthStatus = (): HealthStatus => {
  const memoryBytes = process.memoryUsage().rss;
  const memoryUsageMb = Math.round((memoryBytes / (1024 * 1024)) * 100) / 100;

  return {
    status: 'ok',
    service: 'vaultx-api',
    version: '0.1.0',
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryUsageMb,
    nodeVersion: process.version,
    timestamp: new Date().toISOString(),
  };
};
