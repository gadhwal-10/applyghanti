import { EDUCATION_LABEL, EDUCATION_RANK } from '@/lib/constants';
import { calculateAgeOnDate, toISTDateKey } from '@/lib/ist';
import type {
  EligibilityProfile,
  PhysicalStandardRule,
  Vacancy,
} from '@/types/database';

export type EligibilityStatus = 'eligible' | 'not_eligible' | 'cant_tell';

export interface EligibilityCheckItem {
  criterion: 'Age' | 'Education' | 'Gender' | 'Local language' | 'Physical standards';
  status: EligibilityStatus;
  detail: string;
}

export interface EligibilityResult {
  status: EligibilityStatus;
  checks: EligibilityCheckItem[];
  reasons: string[];
  missingProfileFields: string[];
  missingVacancyFields: string[];
}

function getAgeRelaxationYears(
  vacancy: Vacancy,
  profile: EligibilityProfile
): number {
  const relax = vacancy.age_relaxations;
  if (!relax) return 0;

  let bonus = 0;
  if (profile.category === 'obc_ncl' && relax.obc_ncl) bonus = Math.max(bonus, relax.obc_ncl);
  if (profile.category === 'sc' && relax.sc) bonus = Math.max(bonus, relax.sc);
  if (profile.category === 'st' && relax.st) bonus = Math.max(bonus, relax.st);
  if (profile.category === 'ews' && relax.ews) bonus = Math.max(bonus, relax.ews);
  if (profile.is_pwbd && relax.pwbd) bonus += relax.pwbd;
  if (profile.is_ex_serviceman && relax.ex_serviceman) bonus += relax.ex_serviceman;
  return bonus;
}

function matchPhysicalRule(
  rules: PhysicalStandardRule[],
  profile: EligibilityProfile
): PhysicalStandardRule | null {
  if (!profile.gender) return null;
  const cat = profile.category ?? 'general';

  // Exact gender + category match first
  const exact = rules.find((r) => r.gender === profile.gender && r.category === cat);
  if (exact) return exact;

  // Fallback to gender + 'all' or gender + 'general'
  const byGenderAll = rules.find((r) => r.gender === profile.gender && r.category === 'all');
  if (byGenderAll) return byGenderAll;

  const byGenderGeneral = rules.find((r) => r.gender === profile.gender && r.category === 'general');
  if (byGenderGeneral) return byGenderGeneral;

  // Fallback to all + all
  return rules.find((r) => r.gender === 'all' && r.category === 'all') ?? null;
}

export function evaluateEligibility(
  vacancy: Vacancy,
  profile: EligibilityProfile | null | undefined,
  now: Date = new Date()
): EligibilityResult {
  const checks: EligibilityCheckItem[] = [];
  const reasons: string[] = [];
  const missingProfileFields: string[] = [];
  const missingVacancyFields: string[] = [];

  if (!profile) {
    return {
      status: 'cant_tell',
      checks: [],
      reasons: [],
      missingProfileFields: ['Eligibility profile not added yet'],
      missingVacancyFields: [],
    };
  }

  // 1. Age
  if (vacancy.age_min === null && vacancy.age_max === null) {
    missingVacancyFields.push('Age limits');
    checks.push({
      criterion: 'Age',
      status: 'cant_tell',
      detail: 'Age limits not listed — check official notification.',
    });
  } else if (!profile.date_of_birth) {
    missingProfileFields.push('Date of birth');
    checks.push({
      criterion: 'Age',
      status: 'cant_tell',
      detail: 'Add your date of birth to check age eligibility.',
    });
  } else {
    const refDate = vacancy.age_reference_date ?? toISTDateKey(now);
    const age = calculateAgeOnDate(profile.date_of_birth, refDate);
    if (age === null) {
      missingProfileFields.push('Valid date of birth');
      checks.push({ criterion: 'Age', status: 'cant_tell', detail: 'Invalid date of birth format.' });
    } else {
      const relaxation = getAgeRelaxationYears(vacancy, profile);
      const effectiveMax = vacancy.age_max !== null ? vacancy.age_max + relaxation : null;
      const minOk = vacancy.age_min === null || age >= vacancy.age_min;
      const maxOk = effectiveMax === null || age <= effectiveMax;

      if (!minOk) {
        const msg = `Age on ${refDate} is ${age}; minimum required is ${vacancy.age_min}.`;
        reasons.push(msg);
        checks.push({ criterion: 'Age', status: 'not_eligible', detail: msg });
      } else if (!maxOk) {
        const msg = `Age on ${refDate} is ${age}; maximum allowed${
          relaxation > 0 ? ` (with +${relaxation} yr relaxation)` : ''
        } is ${effectiveMax}.`;
        reasons.push(msg);
        checks.push({ criterion: 'Age', status: 'not_eligible', detail: msg });
      } else if (vacancy.age_reference_date === null) {
        missingVacancyFields.push('Age cut-off date');
        checks.push({
          criterion: 'Age',
          status: 'cant_tell',
          detail: `Age looks within range today (${age}), but official cut-off date is missing — verify notification.`,
        });
      } else {
        checks.push({
          criterion: 'Age',
          status: 'eligible',
          detail: `Age on ${refDate} is ${age} (allowed: ${vacancy.age_min ?? '—'}–${effectiveMax ?? '—'}).`,
        });
      }
    }
  }

  // 2. Education
  if (!vacancy.education_levels || vacancy.education_levels.length === 0) {
    missingVacancyFields.push('Education requirement');
    checks.push({
      criterion: 'Education',
      status: 'cant_tell',
      detail: 'Education criteria not listed — check official notification.',
    });
  } else if (!profile.education_level) {
    missingProfileFields.push('Education level');
    checks.push({
      criterion: 'Education',
      status: 'cant_tell',
      detail: 'Add your education level to check qualification.',
    });
  } else {
    const userRank = EDUCATION_RANK[profile.education_level];
    const minRequiredRank = Math.min(
      ...vacancy.education_levels
        .map((lvl) => EDUCATION_RANK[lvl])
        .filter((r) => r > 0)
    );

    if (userRank === 0 || !Number.isFinite(minRequiredRank)) {
      checks.push({
        criterion: 'Education',
        status: 'cant_tell',
        detail: 'Education requirement is specialized — check official notification.',
      });
    } else if (userRank < minRequiredRank) {
      const reqLabels = vacancy.education_levels.map((l) => EDUCATION_LABEL[l]).join(', ');
      const msg = `Education is ${EDUCATION_LABEL[profile.education_level]}; requires ${reqLabels}.`;
      reasons.push(msg);
      checks.push({ criterion: 'Education', status: 'not_eligible', detail: msg });
    } else if (vacancy.min_percentage !== null && vacancy.min_percentage !== undefined) {
      if (profile.education_percentage === null || profile.education_percentage === undefined) {
        missingProfileFields.push('Education percentage');
        checks.push({
          criterion: 'Education',
          status: 'cant_tell',
          detail: `Minimum ${vacancy.min_percentage}% required — add your percentage.`,
        });
      } else if (profile.education_percentage < vacancy.min_percentage) {
        const msg = `Percentage is ${profile.education_percentage}%; minimum required is ${vacancy.min_percentage}%.`;
        reasons.push(msg);
        checks.push({ criterion: 'Education', status: 'not_eligible', detail: msg });
      } else {
        checks.push({
          criterion: 'Education',
          status: 'eligible',
          detail: `Meets ${EDUCATION_LABEL[profile.education_level]} and ${vacancy.min_percentage}% minimum.`,
        });
      }
    } else {
      checks.push({
        criterion: 'Education',
        status: 'eligible',
        detail:
          vacancy.education_streams && vacancy.education_streams.length > 0
            ? `Meets degree level; verify stream (${vacancy.education_streams.join(', ')}).`
            : `Meets education requirement (${EDUCATION_LABEL[profile.education_level]}).`,
      });
      if (vacancy.education_streams && vacancy.education_streams.length > 0) {
        const streamOk =
          Boolean(profile.education_stream) &&
          vacancy.education_streams.some((s) =>
            profile.education_stream!.toLowerCase().includes(s.toLowerCase())
          );
        if (!streamOk) {
          checks[checks.length - 1] = {
            criterion: 'Education',
            status: 'cant_tell',
            detail: `Requires stream: ${vacancy.education_streams.join(', ')}. Verify in your profile/notification.`,
          };
          missingProfileFields.push('Matching education stream');
        }
      }
    }
  }

  // 3. Gender (only checked when restricted)
  if (vacancy.gender_eligibility && vacancy.gender_eligibility.length > 0) {
    if (!profile.gender) {
      missingProfileFields.push('Gender');
      checks.push({
        criterion: 'Gender',
        status: 'cant_tell',
        detail: `Restricted to ${vacancy.gender_eligibility.join('/')}; add gender in profile.`,
      });
    } else if (!vacancy.gender_eligibility.includes(profile.gender)) {
      const msg = `Only open to ${vacancy.gender_eligibility.join('/')} candidates.`;
      reasons.push(msg);
      checks.push({ criterion: 'Gender', status: 'not_eligible', detail: msg });
    } else {
      checks.push({
        criterion: 'Gender',
        status: 'eligible',
        detail: `Open to ${profile.gender} candidates.`,
      });
    }
  }

  // 4. Local Language (only checked when specified)
  if (vacancy.local_languages && vacancy.local_languages.length > 0) {
    if (!profile.languages || profile.languages.length === 0) {
      missingProfileFields.push('Languages known');
      checks.push({
        criterion: 'Local language',
        status: 'cant_tell',
        detail: `Requires one of: ${vacancy.local_languages.join(', ')}. Add languages in profile.`,
      });
    } else {
      const lowerKnown = profile.languages.map((l) => l.toLowerCase());
      const matched = vacancy.local_languages.filter((l) =>
        lowerKnown.includes(l.toLowerCase())
      );
      if (matched.length === 0) {
        const msg = `Requires local language (${vacancy.local_languages.join(' / ')}), not listed in your profile.`;
        reasons.push(msg);
        checks.push({ criterion: 'Local language', status: 'not_eligible', detail: msg });
      } else {
        checks.push({
          criterion: 'Local language',
          status: 'eligible',
          detail: `Matches required language: ${matched.join(', ')}.`,
        });
      }
    }
  }

  // 5. Physical Standards (only when present on vacancy)
  if (vacancy.physical_standards && vacancy.physical_standards.length > 0) {
    if (!profile.gender) {
      missingProfileFields.push('Gender (for physical standards)');
      checks.push({
        criterion: 'Physical standards',
        status: 'cant_tell',
        detail: 'Add gender and physical measurements to check PST criteria.',
      });
    } else {
      const rule = matchPhysicalRule(vacancy.physical_standards, profile);
      if (!rule) {
        checks.push({
          criterion: 'Physical standards',
          status: 'cant_tell',
          detail: 'No matching physical rule found for your gender/category — check notification.',
        });
      } else {
        const pstIssues: string[] = [];
        const pstMissing: string[] = [];

        if (rule.height_cm !== null) {
          if (profile.height_cm === null) pstMissing.push('Height');
          else if (profile.height_cm < rule.height_cm) {
            pstIssues.push(`Height ${profile.height_cm} cm < required ${rule.height_cm} cm`);
          }
        }
        if (rule.weight_kg !== null) {
          if (profile.weight_kg === null) pstMissing.push('Weight');
          else if (profile.weight_kg < rule.weight_kg) {
            pstIssues.push(`Weight ${profile.weight_kg} kg < required ${rule.weight_kg} kg`);
          }
        }
        if (rule.chest_unexpanded_cm !== null) {
          if (profile.chest_unexpanded_cm === null) pstMissing.push('Chest (unexpanded)');
          else if (profile.chest_unexpanded_cm < rule.chest_unexpanded_cm) {
            pstIssues.push(
              `Unexpanded chest ${profile.chest_unexpanded_cm} cm < required ${rule.chest_unexpanded_cm} cm`
            );
          }
        }
        if (rule.chest_expanded_cm !== null) {
          if (profile.chest_expanded_cm === null) pstMissing.push('Chest (expanded)');
          else if (profile.chest_expanded_cm < rule.chest_expanded_cm) {
            pstIssues.push(
              `Expanded chest ${profile.chest_expanded_cm} cm < required ${rule.chest_expanded_cm} cm`
            );
          }
        }

        if (pstIssues.length > 0) {
          const msg = pstIssues.join('; ');
          reasons.push(msg);
          checks.push({ criterion: 'Physical standards', status: 'not_eligible', detail: msg });
        } else if (pstMissing.length > 0) {
          missingProfileFields.push(...pstMissing);
          checks.push({
            criterion: 'Physical standards',
            status: 'cant_tell',
            detail: `Add ${pstMissing.join(', ')} to verify physical standards.`,
          });
        } else {
          checks.push({
            criterion: 'Physical standards',
            status: 'eligible',
            detail: 'Meets listed height, weight, and chest standards.',
          });
        }
      }
    }
  }

  let status: EligibilityStatus = 'eligible';
  if (checks.some((c) => c.status === 'not_eligible')) {
    status = 'not_eligible';
  } else if (checks.some((c) => c.status === 'cant_tell')) {
    status = 'cant_tell';
  }

  return {
    status,
    checks,
    reasons,
    missingProfileFields,
    missingVacancyFields,
  };
}
