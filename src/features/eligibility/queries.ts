import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth/AuthProvider';
import type { EligibilityProfile } from '@/types/database';

export type EligibilityProfileInput = Omit<EligibilityProfile, 'user_id' | 'updated_at'>;

export function useEligibilityProfileQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['eligibility-profile', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<EligibilityProfile | null> => {
      const { data, error } = await supabase
        .from('eligibility_profiles')
        .select('*')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return (data as EligibilityProfile | null) ?? null;
    },
  });
}

export function useSaveEligibilityProfileMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: EligibilityProfileInput) => {
      if (!user) throw new Error('Sign in required');
      const { data, error } = await supabase
        .from('eligibility_profiles')
        .upsert({ user_id: user.id, ...input })
        .select()
        .single();
      if (error) throw error;
      return data as EligibilityProfile;
    },
    onSuccess: (data) => {
      qc.setQueryData(['eligibility-profile', user?.id], data);
    },
  });
}

export function useDeleteEligibilityProfileMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Sign in required');
      const { error } = await supabase
        .from('eligibility_profiles')
        .delete()
        .eq('user_id', user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.setQueryData(['eligibility-profile', user?.id], null);
    },
  });
}
