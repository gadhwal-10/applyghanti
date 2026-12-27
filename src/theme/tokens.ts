export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  badgeNew: string;
  badgeDummy: string;
  badgeDummyText: string;
  railwayBadgeBg: string;
  railwayBadgeText: string;
  graminBadgeBg: string;
  graminBadgeText: string;
}

export const lightColors: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primary: '#1D4ED8',
  primarySoft: '#DBEAFE',
  primaryText: '#FFFFFF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  info: '#0369A1',
  infoSoft: '#E0F2FE',
  badgeNew: '#0F766E',
  badgeDummy: '#EDE9FE',
  badgeDummyText: '#5B21B6',
  railwayBadgeBg: '#E0F2FE',
  railwayBadgeText: '#075985',
  graminBadgeBg: '#FEF3C7',
  graminBadgeText: '#92400E',
};

export const darkColors: ThemeColors = {
  background: '#0B1120',
  surface: '#111827',
  surfaceAlt: '#1F2937',
  border: '#334155',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  primary: '#60A5FA',
  primarySoft: '#1E3A8A',
  primaryText: '#0B1120',
  success: '#4ADE80',
  successSoft: '#14532D',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  danger: '#F87171',
  dangerSoft: '#450A0A',
  info: '#38BDF8',
  infoSoft: '#082F49',
  badgeNew: '#2DD4BF',
  badgeDummy: '#3B0764',
  badgeDummyText: '#DDD6FE',
  railwayBadgeBg: '#0C4A6E',
  railwayBadgeText: '#BAE6FD',
  graminBadgeBg: '#78350F',
  graminBadgeText: '#FDE68A',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;
