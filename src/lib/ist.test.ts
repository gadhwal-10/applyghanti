import {
  calculateAgeOnDate,
  computeLifecycleStatus,
  formatDeadlineCountdown,
  isNewVacancy,
  isWithinThreeDays,
  toISTDateKey,
} from './ist';

describe('IST utilities', () => {
  it('converts UTC timestamp late at night to next IST date', () => {
    // 2026-12-22T20:00:00Z = 2026-12-23T01:30:00 IST
    expect(toISTDateKey('2026-12-22T20:00:00Z')).toBe('2026-12-23');
  });

  it('computes lifecycle status accurately', () => {
    const now = new Date('2026-12-22T12:00:00Z');
    expect(
      computeLifecycleStatus('2026-12-25T00:00:00Z', '2027-01-10T00:00:00Z', now)
    ).toBe('upcoming');
    expect(
      computeLifecycleStatus('2026-12-10T00:00:00Z', '2026-12-30T00:00:00Z', now)
    ).toBe('open');
    expect(
      computeLifecycleStatus('2026-12-10T00:00:00Z', '2026-12-24T12:00:00Z', now)
    ).toBe('closing_soon');
    expect(
      computeLifecycleStatus('2026-12-01T00:00:00Z', '2026-12-20T00:00:00Z', now)
    ).toBe('closed');
  });

  it('marks newly approved vacancies within 3 days', () => {
    const now = new Date('2026-12-22T12:00:00Z');
    expect(isNewVacancy('2026-12-20T12:00:00Z', now)).toBe(true);
    expect(isNewVacancy('2026-12-18T11:59:59Z', now)).toBe(false);
  });

  it('detects deadlines within 3 days', () => {
    const now = new Date('2026-12-22T12:00:00Z');
    expect(isWithinThreeDays('2026-12-25T11:00:00Z', now)).toBe(true);
    expect(isWithinThreeDays('2026-12-26T00:00:00Z', now)).toBe(false);
    expect(isWithinThreeDays('2026-12-21T00:00:00Z', now)).toBe(false);
  });

  it('formats deadline countdown cleanly', () => {
    const now = new Date('2026-12-22T12:00:00Z');
    expect(formatDeadlineCountdown('2026-12-24T12:00:00Z', now)).toBe('2 days left');
    expect(formatDeadlineCountdown('2026-12-21T12:00:00Z', now)).toBe('Closed');
    expect(formatDeadlineCountdown(null, now)).toBe('Check notification');
  });

  it('calculates exact completed integer age', () => {
    expect(calculateAgeOnDate('2000-08-02', '2026-08-01')).toBe(25);
    expect(calculateAgeOnDate('2000-08-01', '2026-08-01')).toBe(26);
  });
});
