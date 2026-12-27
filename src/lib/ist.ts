import type { LifecycleStatus } from '@/types/database';

export const IST_TIMEZONE = 'Asia/Kolkata';
const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const CLOSING_SOON_MS = 3 * MS_PER_DAY;
export const NEW_BADGE_MS = 3 * MS_PER_DAY;

/**
 * Formats an ISO timestamp strictly in IST (Asia/Kolkata).
 */
export function formatISTDateTime(iso: string | null | undefined, fallback = 'Check notification'): string {
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;

  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${formatted} IST`;
}

/**
 * Formats a date or timestamp strictly as DD Mon YYYY in IST.
 */
export function formatISTDate(value: string | null | undefined, fallback = 'Check notification'): string {
  if (!value) return fallback;

  // Date-only string YYYY-MM-DD: avoid timezone shift by anchoring at IST noon
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+05:30` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return fallback;

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Returns YYYY-MM-DD string in IST.
 */
export function toISTDateKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);

  const year = parts.find((p) => p.type === 'year')?.value ?? '0000';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Computes vacancy lifecycle status consistent with the Postgres view in IST.
 */
export function computeLifecycleStatus(
  applyStartAt: string | null | undefined,
  applyEndAt: string | null | undefined,
  now: Date = new Date()
): LifecycleStatus {
  const nowMs = now.getTime();
  if (applyStartAt) {
    const startMs = new Date(applyStartAt).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) return 'upcoming';
  }
  if (applyEndAt) {
    const endMs = new Date(applyEndAt).getTime();
    if (!Number.isNaN(endMs)) {
      if (nowMs > endMs) return 'closed';
      if (endMs - nowMs <= CLOSING_SOON_MS) return 'closing_soon';
    }
  }
  return 'open';
}

export function isNewVacancy(approvedAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!approvedAt) return false;
  const approvedMs = new Date(approvedAt).getTime();
  if (Number.isNaN(approvedMs)) return false;
  return now.getTime() - approvedMs <= NEW_BADGE_MS;
}

/**
 * Human-readable IST countdown label relative to a deadline.
 */
export function formatDeadlineCountdown(endIso: string | null | undefined, now: Date = new Date()): string {
  if (!endIso) return 'Check notification';
  const endMs = new Date(endIso).getTime();
  if (Number.isNaN(endMs)) return 'Check notification';

  const diffMs = endMs - now.getTime();
  if (diffMs < 0) return 'Closed';

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days >= 1) return days === 1 ? '1 day left' : `${days} days left`;
  if (hours >= 1) return hours === 1 ? '1 hr left' : `${hours} hrs left`;
  const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
  return `${mins} min left`;
}

/**
 * Returns true if the deadline is within 3 days from now and has not passed.
 */
export function isWithinThreeDays(endIso: string | null | undefined, now: Date = new Date()): boolean {
  if (!endIso) return false;
  const endMs = new Date(endIso).getTime();
  if (Number.isNaN(endMs)) return false;
  const diff = endMs - now.getTime();
  return diff >= 0 && diff <= CLOSING_SOON_MS;
}

/**
 * Calculates completed integer age in years on a reference date (YYYY-MM-DD).
 */
export function calculateAgeOnDate(dobIso: string, referenceDateIso: string): number | null {
  const dobMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIso);
  const refMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDateIso);
  if (!dobMatch || !refMatch) return null;

  const dy = Number(dobMatch[1]);
  const dm = Number(dobMatch[2]);
  const dd = Number(dobMatch[3]);
  const ry = Number(refMatch[1]);
  const rm = Number(refMatch[2]);
  const rd = Number(refMatch[3]);

  let age = ry - dy;
  if (rm < dm || (rm === dm && rd < dd)) {
    age -= 1;
  }
  return age;
}
