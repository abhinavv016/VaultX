import { useQuery } from '@tanstack/react-query';
import { fetchHealthStatus, type HealthCheckResult } from '@/services/healthService';

export const HEALTH_QUERY_KEY = ['system', 'health'] as const;

export const useHealthCheck = () => {
  return useQuery<HealthCheckResult, Error>({
    queryKey: HEALTH_QUERY_KEY,
    queryFn: fetchHealthStatus,
    retry: 1,
    refetchOnWindowFocus: false,
  });
};
