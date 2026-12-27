import type { EducationLevel, LifecycleStatus, VacancyCategory, VacancyWithLifecycle } from '@/types/database';

export interface VacancyFilters {
  lifecycle?: LifecycleStatus | 'all';
  category?: VacancyCategory | null;
  subCategory?: 'railway_rrb' | 'gramin_bank_rrb' | null;
  state?: string | null;
  qualification?: EducationLevel | null;
  search?: string;
}

export function applyVacancyFilters(
  items: VacancyWithLifecycle[],
  filters: VacancyFilters
): VacancyWithLifecycle[] {
  const search = filters.search?.trim().toLowerCase() ?? '';

  return items.filter((item) => {
    if (filters.lifecycle && filters.lifecycle !== 'all' && item.lifecycle_status !== filters.lifecycle) {
      return false;
    }
    if (filters.category && item.category !== filters.category) {
      return false;
    }
    if (filters.subCategory && item.sub_category !== filters.subCategory) {
      return false;
    }
    if (filters.state) {
      const hasState =
        item.states.includes('All India') ||
        item.states.some((s) => s.toLowerCase() === filters.state!.toLowerCase());
      if (!hasState) return false;
    }
    if (filters.qualification) {
      if (item.education_levels.length > 0 && !item.education_levels.includes(filters.qualification)) {
        return false;
      }
    }
    if (search) {
      const haystack = `${item.title} ${item.organisation} ${item.description ?? ''} ${item.sub_category ?? ''}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}
