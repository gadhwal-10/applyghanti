import { CHECK_NOTIFICATION, SUB_CATEGORY_LABELS } from '@/lib/constants';
import type { AgeRelaxations, FeeDetails, Vacancy } from '@/types/database';

export function displayOrCheck(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return CHECK_NOTIFICATION;
  if (typeof value === 'string' && value.trim().length === 0) return CHECK_NOTIFICATION;
  return String(value);
}

export function getRrbDistinctionBadge(
  subCategory: string | null | undefined
): { label: string; tone: 'railway' | 'gramin' } | null {
  if (subCategory === 'railway_rrb') {
    return { label: 'Railway RRB', tone: 'railway' };
  }
  if (subCategory === 'gramin_bank_rrb') {
    return { label: 'Gramin Bank RRB', tone: 'gramin' };
  }
  return null;
}

export function getSubCategoryLabel(subCategory: string | null | undefined): string | null {
  if (!subCategory) return null;
  return SUB_CATEGORY_LABELS[subCategory] ?? null;
}

export function formatAgeRelaxations(relaxations: AgeRelaxations | null | undefined): string {
  if (!relaxations) return CHECK_NOTIFICATION;
  const parts: string[] = [];
  if (relaxations.obc_ncl) parts.push(`OBC (NCL): +${relaxations.obc_ncl} yrs`);
  if (relaxations.sc) parts.push(`SC: +${relaxations.sc} yrs`);
  if (relaxations.st) parts.push(`ST: +${relaxations.st} yrs`);
  if (relaxations.ews) parts.push(`EWS: +${relaxations.ews} yrs`);
  if (relaxations.pwbd) parts.push(`PwBD: +${relaxations.pwbd} yrs`);
  if (relaxations.ex_serviceman) parts.push(`Ex-SM: +${relaxations.ex_serviceman} yrs`);
  if (relaxations.notes) parts.push(relaxations.notes);
  return parts.length > 0 ? parts.join(' • ') : CHECK_NOTIFICATION;
}

export function formatFeeDetails(fee: FeeDetails | null | undefined): string[] {
  if (!fee) return [CHECK_NOTIFICATION];
  const lines: string[] = [];
  if (fee.general !== undefined && fee.general !== null) lines.push(`General/UR: ₹${fee.general}`);
  if (fee.obc_ncl !== undefined && fee.obc_ncl !== null) lines.push(`OBC (NCL): ₹${fee.obc_ncl}`);
  if (fee.ews !== undefined && fee.ews !== null) lines.push(`EWS: ₹${fee.ews}`);
  if (fee.sc !== undefined && fee.sc !== null) lines.push(`SC: ₹${fee.sc}`);
  if (fee.st !== undefined && fee.st !== null) lines.push(`ST: ₹${fee.st}`);
  if (fee.female !== undefined && fee.female !== null) lines.push(`Female: ₹${fee.female}`);
  if (fee.pwbd !== undefined && fee.pwbd !== null) lines.push(`PwBD: ₹${fee.pwbd}`);
  if (fee.notes) lines.push(fee.notes);
  return lines.length > 0 ? lines : [CHECK_NOTIFICATION];
}

export function formatTotalVacancies(v: Pick<Vacancy, 'total_vacancies'>): string {
  if (v.total_vacancies === null || v.total_vacancies === undefined) return CHECK_NOTIFICATION;
  return new Intl.NumberFormat('en-IN').format(v.total_vacancies);
}
