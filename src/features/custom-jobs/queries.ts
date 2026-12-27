import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth/AuthProvider';
import type { CustomJob } from '@/types/database';
import type { CustomJobFormValues } from './schemas';

function normalizeDeadlineToIso(value?: string): string | null {
  if (!value?.trim()) return null;
  const trimmed = value.trim();
  // If user enters YYYY-MM-DD, interpret end-of-day IST
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T23:59:00+05:30`).toISOString();
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function useCustomJobsQuery(includeArchived = false) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['custom-jobs', user?.id, includeArchived],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<CustomJob[]> => {
      let query = supabase
        .from('custom_jobs')
        .select('*')
        .eq('user_id', user!.id)
        .order('apply_deadline_at', { ascending: true, nullsFirst: false })
        .order('updated_at', { ascending: false });

      if (!includeArchived) {
        query = query.eq('is_archived', false);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data as CustomJob[]) ?? [];
    },
  });
}

export function useCustomJobQuery(id: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['custom-job', user?.id, id],
    enabled: Boolean(user?.id && id),
    queryFn: async (): Promise<CustomJob | null> => {
      const { data, error } = await supabase
        .from('custom_jobs')
        .select('*')
        .eq('user_id', user!.id)
        .eq('id', id!)
        .maybeSingle();
      if (error) throw error;
      return (data as CustomJob | null) ?? null;
    },
  });
}

export function useCreateCustomJobMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: CustomJobFormValues) => {
      if (!user) throw new Error('Sign in required');
      const isApplied =
        values.is_applied ||
        ['applied', 'oa', 'shortlisted', 'technical round', 'hr round', 'offer'].includes(
          values.custom_status.trim().toLowerCase()
        );

      const { data, error } = await supabase
        .from('custom_jobs')
        .insert({
          user_id: user.id,
          company: values.company,
          role: values.role,
          job_url: values.job_url || null,
          location: values.location || null,
          salary: values.salary || null,
          apply_deadline_at: normalizeDeadlineToIso(values.apply_deadline_at),
          applied_date: values.applied_date || null,
          interview_dates: values.interview_dates,
          contact_person: values.contact_person || null,
          notes: values.notes || null,
          resume_version: values.resume_version || null,
          custom_status: values.custom_status,
          is_applied: isApplied,
          is_archived: false,
        })
        .select()
        .single();
      if (error) throw error;
      return data as CustomJob;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['custom-jobs', user?.id] });
      qc.invalidateQueries({ queryKey: ['notifications', user?.id] });
    },
  });
}

export function useUpdateCustomJobMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id: string; values: CustomJobFormValues }) => {
      if (!user) throw new Error('Sign in required');
      const isApplied =
        values.is_applied ||
        ['applied', 'oa', 'shortlisted', 'technical round', 'hr round', 'offer'].includes(
          values.custom_status.trim().toLowerCase()
        );

      const { data, error } = await supabase
        .from('custom_jobs')
        .update({
          company: values.company,
          role: values.role,
          job_url: values.job_url || null,
          location: values.location || null,
          salary: values.salary || null,
          apply_deadline_at: normalizeDeadlineToIso(values.apply_deadline_at),
          applied_date: values.applied_date || null,
          interview_dates: values.interview_dates,
          contact_person: values.contact_person || null,
          notes: values.notes || null,
          resume_version: values.resume_version || null,
          custom_status: values.custom_status,
          is_applied: isApplied,
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();
      if (error) throw error;
      return data as CustomJob;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['custom-jobs', user?.id] });
      qc.setQueryData(['custom-job', user?.id, data.id], data);
    },
  });
}

export function useToggleArchiveCustomJobMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, archive }: { id: string; archive: boolean }) => {
      if (!user) throw new Error('Sign in required');
      const { error } = await supabase
        .from('custom_jobs')
        .update({ is_archived: archive })
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) throw error;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['custom-jobs', user?.id] });
      qc.invalidateQueries({ queryKey: ['custom-job', user?.id, vars.id] });
    },
  });
}

export function useDeleteCustomJobMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!user) throw new Error('Sign in required');
      const { error } = await supabase
        .from('custom_jobs')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['custom-jobs', user?.id] });
    },
  });
}
