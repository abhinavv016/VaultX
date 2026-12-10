export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface HealthStatus {
  status: 'ok';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  memoryUsageMb: number;
  nodeVersion: string;
  timestamp: string;
}

export interface ApiErrorPayload {
  success: false;
  message: string;
  code: string;
  timestamp?: string;
}

export interface UserProfile {
  id: string;
  clerkId: string;
  email: string;
  name: string | null;
  profileImage: string | null;
  storageUsed: string;
  storageLimit: string;
  storageUsedPercent: number;
  createdAt: string;
  updatedAt: string;
}
