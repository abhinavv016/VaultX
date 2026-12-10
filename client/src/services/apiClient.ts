import axios, { type AxiosError } from 'axios';
import type { ApiErrorPayload } from '@/types/api';
import { clientEnv } from '@/utils/env';

type TokenProvider = () => Promise<string | null>;

let authTokenProvider: TokenProvider | null = null;

export const setAuthTokenProvider = (provider: TokenProvider | null): void => {
  authTokenProvider = provider;
};

export const apiClient = axios.create({
  baseURL: clientEnv.apiBaseUrl,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

apiClient.interceptors.request.use(async (config) => {
  if (authTokenProvider) {
    const token = await authTokenProvider();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    const serverMessage = error.response?.data?.message;
    const message = serverMessage ?? error.message ?? 'Unexpected network error';
    return Promise.reject(new Error(message));
  },
);
