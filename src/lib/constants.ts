import type {
  ApplicationStatus,
  EducationLevel,
  GenderType,
  ReservationCategory,
  VacancyCategory,
} from '@/types/database';

export const APP_NAME = 'ApplyGhanti';
export const SUPPORT_EMAIL = 'applyghanti@gmail.com';
export const CHECK_NOTIFICATION = 'Check notification';
export const NON_GOV_DISCLAIMER =
  'ApplyGhanti is an independent job discovery and tracking app. It is NOT affiliated with, endorsed by, or representing any government entity. Always verify details on the official notification before applying.';

export const PASSWORD_WARNING =
  'Never store application portal passwords, OTPs, or banking details here.';

export interface CategoryMeta {
  value: VacancyCategory;
  label: string;
  shortLabel: string;
}

export const VACANCY_CATEGORIES: CategoryMeta[] = [
  { value: 'ssc', label: 'SSC', shortLabel: 'SSC' },
  { value: 'upsc', label: 'UPSC', shortLabel: 'UPSC' },
  { value: 'banking', label: 'Banking (incl. Gramin Bank)', shortLabel: 'Banking' },
  { value: 'railway', label: 'Railway (Railway RRB)', shortLabel: 'Railway' },
  { value: 'police_defence', label: 'Police & Defence', shortLabel: 'Police/Defence' },
  { value: 'state_psc', label: 'State PSC', shortLabel: 'State PSC' },
  { value: 'teaching', label: 'Teaching', shortLabel: 'Teaching' },
  { value: 'psu', label: 'PSU', shortLabel: 'PSU' },
  { value: 'other', label: 'Other', shortLabel: 'Other' },
];

export const CATEGORY_LABEL_MAP: Record<VacancyCategory, string> = VACANCY_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.value] = item.label;
    return acc;
  },
  {} as Record<VacancyCategory, string>
);

export const SUB_CATEGORY_LABELS: Record<string, string> = {
  railway_rrb: 'Railway RRB',
  gramin_bank_rrb: 'Gramin Bank RRB (IBPS)',
  ibps_banking: 'IBPS Banking',
  ssc: 'SSC',
  upsc: 'UPSC',
};

export const RRB_SUBCATEGORY_FILTERS = [
  { value: 'railway_rrb', label: 'Railway RRB only' },
  { value: 'gramin_bank_rrb', label: 'Gramin Bank RRB only' },
] as const;

export const APPLICATION_STATUSES: { value: ApplicationStatus; label: string; colorKey: string }[] = [
  { value: 'saved', label: 'Saved', colorKey: 'info' },
  { value: 'applied', label: 'Applied', colorKey: 'primary' },
  { value: 'admit_card', label: 'Admit card', colorKey: 'warning' },
  { value: 'exam_or_interview', label: 'Exam / Interview', colorKey: 'warning' },
  { value: 'selected', label: 'Selected', colorKey: 'success' },
  { value: 'rejected', label: 'Rejected', colorKey: 'danger' },
];

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  saved: 'Saved',
  applied: 'Applied',
  admit_card: 'Admit card',
  exam_or_interview: 'Exam or Interview',
  selected: 'Selected',
  rejected: 'Rejected',
};

export const EDUCATION_LEVELS: { value: EducationLevel; label: string; rank: number }[] = [
  { value: '10th', label: '10th Pass (Matric)', rank: 1 },
  { value: '12th', label: '12th Pass (Inter/HS)', rank: 2 },
  { value: 'iti', label: 'ITI', rank: 3 },
  { value: 'diploma', label: 'Diploma', rank: 4 },
  { value: 'graduate', label: 'Graduate (Bachelor)', rank: 5 },
  { value: 'post_graduate', label: 'Post Graduate (Master)', rank: 6 },
  { value: 'doctorate', label: 'Doctorate (PhD)', rank: 7 },
  { value: 'other', label: 'Other', rank: 0 },
];

export const EDUCATION_RANK: Record<EducationLevel, number> = EDUCATION_LEVELS.reduce(
  (acc, item) => {
    acc[item.value] = item.rank;
    return acc;
  },
  {} as Record<EducationLevel, number>
);

export const EDUCATION_LABEL: Record<EducationLevel, string> = EDUCATION_LEVELS.reduce(
  (acc, item) => {
    acc[item.value] = item.label;
    return acc;
  },
  {} as Record<EducationLevel, string>
);

export const RESERVATION_CATEGORIES: { value: ReservationCategory; label: string }[] = [
  { value: 'general', label: 'General / UR' },
  { value: 'obc_ncl', label: 'OBC (NCL)' },
  { value: 'ews', label: 'EWS' },
  { value: 'sc', label: 'SC' },
  { value: 'st', label: 'ST' },
];

export const GENDER_OPTIONS: { value: GenderType; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

export const CUSTOM_JOB_STATUS_PRESETS = [
  'Saved',
  'Applied',
  'OA',
  'Shortlisted',
  'Technical Round',
  'HR Round',
  'Offer',
  'Rejected',
];

export const INDIAN_STATES = [
  'All India',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const INDIAN_LANGUAGES = [
  'Hindi',
  'English',
  'Bengali',
  'Marathi',
  'Telugu',
  'Tamil',
  'Gujarati',
  'Urdu',
  'Kannada',
  'Odia',
  'Malayalam',
  'Punjabi',
  'Assamese',
  'Maithili',
  'Konkani',
  'Manipuri',
  'Nepali',
  'Kashmiri',
  'Sindhi',
  'Dogri',
  'Bodo',
  'Santhali',
  'Sanskrit',
];
