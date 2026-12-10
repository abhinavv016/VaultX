import { useAuth } from '@clerk/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchCurrentUser, syncCurrentUser } from '@/services/authService';
import type { UserProfile } from '@/types/api';

export const CURRENT_USER_QUERY_KEY = ['auth', 'me'] as const;

export const useCurrentUser = () => {
  const { isLoaded, isSignedIn, userId } = useAuth();

  return useQuery<UserProfile, Error>({
    queryKey: [...CURRENT_USER_QUERY_KEY, userId],
    queryFn: fetchCurrentUser,
    enabled: Boolean(isLoaded && isSignedIn && userId),
    retry: 1,
    refetchOnWindowFocus: false,
  });
};

export const useSyncCurrentUser = () => {
  const queryClient = useQueryClient();
  const { userId } = useAuth();

  return useMutation<UserProfile, Error>({
    mutationFn: syncCurrentUser,
    onSuccess: (updatedUser) => {
      queryClient.setQueryData([...CURRENT_USER_QUERY_KEY, userId], updatedUser);
    },
  });
};
