import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { isSupabaseConfigured } from '@/lib/env';
import { computeLifecycleStatus, isNewVacancy } from '@/lib/ist';
import type {
  VacancyPost,
  VacancyUpdate,
  VacancyWithLifecycle,
} from '@/types/database';
import { DUMMY_POSTS, DUMMY_VACANCIES } from './dummyData';
import { applyVacancyFilters, type VacancyFilters } from './filters';

export { applyVacancyFilters, type VacancyFilters };

function hydrateLifecycle(row: VacancyWithLifecycle): VacancyWithLifecycle {
  return {
    ...row,
    lifecycle_status: computeLifecycleStatus(row.apply_start_at, row.apply_end_at),
    is_new: isNewVacancy(row.approved_at),
  };
}

export function useVacanciesQuery(filters: VacancyFilters) {
  return useQuery({
    queryKey: ['vacancies', 'approved'],
    queryFn: async (): Promise<VacancyWithLifecycle[]> => {
      if (!isSupabaseConfigured) {
        return DUMMY_VACANCIES.map(hydrateLifecycle);
      }

      const { data, error } = await supabase
        .from('vacancies_with_lifecycle')
        .select('*')
        .order('apply_end_at', { ascending: true, nullsFirst: false });

      if (error) throw error;
      return ((data as VacancyWithLifecycle[]) ?? []).map(hydrateLifecycle);
    },
    select: (data) => applyVacancyFilters(data, filters),
  });
}

export function useVacancyDetailQuery(id: string | undefined) {
  return useQuery({
    queryKey: ['vacancy', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<{
      vacancy: VacancyWithLifecycle;
      posts: VacancyPost[];
      updates: VacancyUpdate[];
    }> => {
      if (!isSupabaseConfigured) {
        const found = DUMMY_VACANCIES.find((v) => v.id === id);
        if (!found) throw new Error('Vacancy not found');
        return {
          vacancy: hydrateLifecycle(found),
          posts: DUMMY_POSTS[found.id] ?? [],
          updates: [],
        };
      }

      const [vacancyRes, postsRes, updatesRes] = await Promise.all([
        supabase.from('vacancies_with_lifecycle').select('*').eq('id', id!).single(),
        supabase.from('vacancy_posts').select('*').eq('vacancy_id', id!).order('post_name'),
        supabase
          .from('vacancy_updates')
          .select('*')
          .eq('vacancy_id', id!)
          .eq('status', 'approved')
          .order('detected_at', { ascending: false }),
      ]);

      if (vacancyRes.error) throw vacancyRes.error;
      return {
        vacancy: hydrateLifecycle(vacancyRes.data as VacancyWithLifecycle),
        posts: (postsRes.data as VacancyPost[]) ?? [],
        updates: (updatesRes.data as VacancyUpdate[]) ?? [],
      };
    },
  });
}

export async function getVacancyPdfSignedUrl(path: string): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.storage
    .from('vacancy-pdfs')
    .createSignedUrl(path, 60 * 15);
  if (error) return null;
  return data.signedUrl;
}
