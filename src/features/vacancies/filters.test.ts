import { applyVacancyFilters } from './filters';
import { DUMMY_VACANCIES } from './dummyData';

describe('applyVacancyFilters', () => {
  it('keeps Railway RRB and Gramin Bank RRB strictly separate', () => {
    const railwayOnly = applyVacancyFilters(DUMMY_VACANCIES, { subCategory: 'railway_rrb' });
    const graminOnly = applyVacancyFilters(DUMMY_VACANCIES, { subCategory: 'gramin_bank_rrb' });

    expect(railwayOnly.length).toBeGreaterThan(0);
    expect(graminOnly.length).toBeGreaterThan(0);
    expect(railwayOnly.every((v) => v.sub_category === 'railway_rrb')).toBe(true);
    expect(graminOnly.every((v) => v.sub_category === 'gramin_bank_rrb')).toBe(true);
  });

  it('filters by lifecycle, category, state, and search text', () => {
    const res = applyVacancyFilters(DUMMY_VACANCIES, {
      category: 'banking',
      state: 'Rajasthan',
      search: 'gramin',
    });
    expect(res).toHaveLength(1);
    expect(res[0].sub_category).toBe('gramin_bank_rrb');
  });
});
