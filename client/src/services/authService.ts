import { apiClient } from '@/services/apiClient';
import type { ApiResponse, UserProfile } from '@/types/api';

export const fetchCurrentUser = async (): Promise<UserProfile> => {
  const response = await apiClient.get<ApiResponse<UserProfile>>('/auth/me');
  return response.data.data;
};

export const syncCurrentUser = async (): Promise<UserProfile> => {
  const response = await apiClient.post<ApiResponse<UserProfile>>('/auth/sync');
  return response.data.data;
};
