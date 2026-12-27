import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth/AuthProvider';
import type { ApplicationRecord, ApplicationStatus } from '@/types/database';

export interface SaveApplicationInput {
  vacancy_id: string;
  status: ApplicationStatus;
  application_number?: string | null;
  applied_date?: string | null;
  notes?: string | null;
}

export function useApplicationsQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['applications', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<ApplicationRecord[]> => {
      const { data, error } = await supabase
        .from('applications')
        .select('*, vacancy:vacancies_with_lifecycle(*)')
        .eq('user_id', user!.id)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return (data as ApplicationRecord[]) ?? [];
    },
  });
}

export function useApplicationByVacancyQuery(vacancyId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['application', user?.id, vacancyId],
    enabled: Boolean(user?.id && vacancyId),
    queryFn: async (): Promise<ApplicationRecord | null> => {
      const { data, error } = await supabase
        .from('applications')
        .select('*')
        .eq('user_id', user!.id)
        .eq('vacancy_id', vacancyId!)
        .maybeSingle();
      if (error) throw error;
      return (data as ApplicationRecord | null) ?? null;
    },
  });
}

export function useUpsertApplicationMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: SaveApplicationInput) => {
      if (!user) throw new Error('Please sign in to track applications.');
      const { data, error } = await supabase
        .from('applications')
        .upsert(
          {
            user_id: user.id,
            vacancy_id: input.vacancy_id,
            status: input.status,
            application_number: input.application_number?.trim() || null,
            applied_date: input.applied_date || null,
            notes: input.notes?.trim() || null,
          },
          { onConflict: 'user_id,vacancy_id' }
        )
        .select()
        .single();
      if (error) throw error;
      return data as ApplicationRecord;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['applications', user?.id] });
      qc.setQueryData(['application', user?.id, data.vacancy_id], data);
      qc.invalidateQueries({ queryKey: ['notifications', user?.id] });
    },
  });
}

export function useDeleteApplicationMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vacancyId: string) => {
      if (!user) throw new Error('Please sign in.');
      const { error } = await supabase
        .from('applications')
        .delete()
        .eq('user_id', user.id)
        .eq('vacancy_id', vacancyId);
      if (error) throw error;
      return vacancyId;
    },
    onSuccess: (vacancyId) => {
      qc.invalidateQueries({ queryKey: ['applications', user?.id] });
      qc.setQueryData(['application', user?.id, vacancyId], null);
    },
  });
}
