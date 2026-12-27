import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { IngestionRun, SourceRecord, Vacancy, VacancyUpdate } from '@/types/database';

export function useAdminDraftsQuery() {
  return useQuery({
    queryKey: ['admin', 'drafts'],
    queryFn: async (): Promise<Vacancy[]> => {
      const { data, error } = await supabase
        .from('vacancies')
        .select('*')
        .eq('status', 'draft')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as Vacancy[]) ?? [];
    },
  });
}

export function useAdminDraftUpdatesQuery() {
  return useQuery({
    queryKey: ['admin', 'updates'],
    queryFn: async (): Promise<VacancyUpdate[]> => {
      const { data, error } = await supabase
        .from('vacancy_updates')
        .select('*')
        .eq('status', 'draft')
        .order('detected_at', { ascending: false });
      if (error) throw error;
      return (data as VacancyUpdate[]) ?? [];
    },
  });
}

export function useAdminVacancyQuery(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'vacancy', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<Vacancy> => {
      const { data, error } = await supabase.from('vacancies').select('*').eq('id', id!).single();
      if (error) throw error;
      return data as Vacancy;
    },
  });
}

export function useAdminSaveVacancyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Vacancy> & { id?: string }) => {
      if (payload.id) {
        const { id, ...rest } = payload;
        const { data, error } = await supabase
          .from('vacancies')
          .update(rest)
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        return data as Vacancy;
      }
      const { data, error } = await supabase
        .from('vacancies')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data as Vacancy;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      qc.invalidateQueries({ queryKey: ['vacancies'] });
    },
  });
}

export function useAdminApproveUpdateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      update,
      userId,
      approve,
    }: {
      update: VacancyUpdate;
      userId: string;
      approve: boolean;
    }) => {
      if (approve && update.proposed_changes && Object.keys(update.proposed_changes).length > 0) {
        const patch: Record<string, unknown> = { last_verified_at: new Date().toISOString() };
        for (const [field, diff] of Object.entries(update.proposed_changes)) {
          patch[field] = diff.new;
        }
        const { error: vacErr } = await supabase
          .from('vacancies')
          .update(patch)
          .eq('id', update.vacancy_id);
        if (vacErr) throw vacErr;
      }
      const { error } = await supabase
        .from('vacancy_updates')
        .update({
          status: approve ? 'approved' : 'rejected',
          reviewed_by: userId,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', update.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      qc.invalidateQueries({ queryKey: ['vacancies'] });
    },
  });
}

export function useAdminSourcesQuery() {
  return useQuery({
    queryKey: ['admin', 'sources'],
    queryFn: async (): Promise<SourceRecord[]> => {
      const { data, error } = await supabase
        .from('sources')
        .select('*')
        .order('kind')
        .order('name');
      if (error) throw error;
      return (data as SourceRecord[]) ?? [];
    },
  });
}

export function useAdminIngestionRunsQuery() {
  return useQuery({
    queryKey: ['admin', 'ingestion-runs'],
    queryFn: async (): Promise<IngestionRun[]> => {
      const { data, error } = await supabase
        .from('ingestion_runs')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(40);
      if (error) throw error;
      return (data as IngestionRun[]) ?? [];
    },
  });
}

export function useAdminToggleSourceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('sources').update({ is_active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'sources'] });
    },
  });
}

export function useAdminTriggerCollectorMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sourceSlug?: string) => {
      const { data, error } = await supabase.functions.invoke('admin-trigger-collect', {
        body: sourceSlug ? { source_slug: sourceSlug } : {},
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}
