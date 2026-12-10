export interface ClientEnv {
  apiBaseUrl: string;
  appName: string;
  clerkPublishableKey: string;
}

const requirePublicEnv = (value: string | undefined, name: string): string => {
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required frontend environment variable: ${name}`);
  }
  return value;
};

export const clientEnv: ClientEnv = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5001/api',
  appName: import.meta.env.VITE_APP_NAME ?? 'VaultX',
  clerkPublishableKey: requirePublicEnv(
    import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
    'VITE_CLERK_PUBLISHABLE_KEY',
  ),
};
