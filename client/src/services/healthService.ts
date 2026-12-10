import { apiClient } from '@/services/apiClient';
import type { ApiResponse, HealthStatus } from '@/types/api';

export interface HealthCheckResult {
  health: HealthStatus;
  latencyMs: number;
}

export const fetchHealthStatus = async (): Promise<HealthCheckResult> => {
  const startedAt = performance.now();
  const response = await apiClient.get<ApiResponse<HealthStatus>>('/health');
  const latencyMs = Math.round(performance.now() - startedAt);

  return {
    health: response.data.data,
    latencyMs,
  };
};
