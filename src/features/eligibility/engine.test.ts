import { evaluateEligibility } from './engine';
import type { EligibilityProfile, Vacancy } from '@/types/database';

function makeVacancy(overrides: Partial<Vacancy> = {}): Vacancy {
  return {
    id: 'v1',
    canonical_key: 'k1',
    status: 'approved',
    is_dummy: true,
    title: '[DUMMY] Test Vacancy',
    organisation: 'Test Org',
    category: 'ssc',
    sub_category: null,
    description: null,
    total_vacancies: 100,
    state_wise_vacancies: null,
    states: ['All India'],
    apply_start_at: null,
    apply_end_at: null,
    fee_deadline_at: null,
    correction_start_at: null,
    correction_end_at: null,
    admit_card_date: null,
    admit_card_text: null,
    exam_date: null,
    exam_date_text: null,
    result_date: null,
    result_date_text: null,
    age_min: 18,
    age_max: 27,
    age_reference_date: '2026-08-01',
    age_relaxations: { obc_ncl: 3, sc: 5, st: 5, pwbd: 10, ex_serviceman: 3 },
    education_levels: ['graduate'],
    education_summary: 'Graduate',
    education_streams: [],
    min_percentage: null,
    local_languages: [],
    gender_eligibility: null,
    physical_standards: null,
    fee_details: null,
    selection_stages: [],
    required_documents: [],
    pay_level: null,
    location: null,
    notification_pdf_path: null,
    notification_pdf_url: null,
    official_apply_url: null,
    official_source_url: null,
    source_id: null,
    discovery_source_name: null,
    discovery_source_url: null,
    extraction_confidence: null,
    content_hash: null,
    last_verified_at: null,
    approved_by: null,
    approved_at: null,
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeProfile(overrides: Partial<EligibilityProfile> = {}): EligibilityProfile {
  return {
    user_id: 'u1',
    date_of_birth: '2000-05-15', // age 26 on 2026-08-01
    gender: 'male',
    category: 'general',
    is_pwbd: false,
    is_ex_serviceman: false,
    domicile_state: 'Rajasthan',
    education_level: 'graduate',
    education_stream: 'B.Sc',
    education_percentage: 72,
    languages: ['Hindi', 'English'],
    height_cm: 172,
    weight_kg: 68,
    chest_unexpanded_cm: 82,
    chest_expanded_cm: 87,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('evaluateEligibility', () => {
  it('returns cant_tell when profile is missing', () => {
    const res = evaluateEligibility(makeVacancy(), null);
    expect(res.status).toBe('cant_tell');
    expect(res.missingProfileFields.length).toBeGreaterThan(0);
  });

  it('returns eligible for qualifying general candidate', () => {
    const res = evaluateEligibility(makeVacancy(), makeProfile());
    expect(res.status).toBe('eligible');
    expect(res.reasons).toHaveLength(0);
  });

  it('applies OBC-NCL age relaxation correctly', () => {
    const v = makeVacancy(); // max 27 + 3 = 30
    const profile = makeProfile({ date_of_birth: '1997-01-01', category: 'obc_ncl' }); // age 29
    expect(evaluateEligibility(v, profile).status).toBe('eligible');

    const generalProfile = makeProfile({ date_of_birth: '1997-01-01', category: 'general' }); // age 29 > 27
    const fail = evaluateEligibility(v, generalProfile);
    expect(fail.status).toBe('not_eligible');
    expect(fail.reasons[0]).toContain('maximum allowed');
  });

  it('stacks PwBD relaxation on top of category relaxation', () => {
    const v = makeVacancy(); // max 27 + 5 (SC) + 10 (PwBD) = 42
    const profile = makeProfile({ date_of_birth: '1986-01-01', category: 'sc', is_pwbd: true }); // age 40
    expect(evaluateEligibility(v, profile).status).toBe('eligible');
  });

  it('flags insufficient education clearly', () => {
    const res = evaluateEligibility(makeVacancy(), makeProfile({ education_level: '12th' }));
    expect(res.status).toBe('not_eligible');
    expect(res.reasons.some((r) => r.includes('Education'))).toBe(true);
  });

  it('flags missing local language requirement', () => {
    const v = makeVacancy({ local_languages: ['Tamil'] });
    const res = evaluateEligibility(v, makeProfile({ languages: ['Hindi'] }));
    expect(res.status).toBe('not_eligible');
    expect(res.reasons.some((r) => r.includes('local language'))).toBe(true);
  });

  it('checks gender/category specific physical standards', () => {
    const v = makeVacancy({
      physical_standards: [
        {
          gender: 'male',
          category: 'general',
          height_cm: 170,
          weight_kg: null,
          chest_unexpanded_cm: 81,
          chest_expanded_cm: 86,
        },
        {
          gender: 'male',
          category: 'st',
          height_cm: 162,
          weight_kg: null,
          chest_unexpanded_cm: 76,
          chest_expanded_cm: 81,
        },
      ],
    });

    // ST candidate at 165 cm passes ST rule
    expect(
      evaluateEligibility(
        v,
        makeProfile({ category: 'st', height_cm: 165, chest_unexpanded_cm: 78, chest_expanded_cm: 83 })
      ).status
    ).toBe('eligible');

    // General candidate at 165 cm fails General rule
    const fail = evaluateEligibility(v, makeProfile({ category: 'general', height_cm: 165 }));
    expect(fail.status).toBe('not_eligible');
    expect(fail.reasons.some((r) => r.includes('Height'))).toBe(true);
  });

  it('returns cant_tell when vacancy omits age reference date', () => {
    const res = evaluateEligibility(makeVacancy({ age_reference_date: null }), makeProfile());
    expect(res.status).toBe('cant_tell');
    expect(res.missingVacancyFields).toContain('Age cut-off date');
  });
});
