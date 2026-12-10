import { useAuth } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { setAuthTokenProvider } from '@/services/apiClient';

/**
 * Connects Clerk's active session token to Axios requests and clears cached
 * user-scoped queries whenever the active user signs out or switches accounts.
 */
export const ClerkApiBridge = () => {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    setAuthTokenProvider(async () => {
      try {
        return await getToken();
      } catch {
        return null;
      }
    });
    return () => {
      setAuthTokenProvider(null);
    };
  }, [getToken]);

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      queryClient.removeQueries({ queryKey: ['auth'] });
    }
  }, [isLoaded, isSignedIn, userId, queryClient]);

  return null;
};
