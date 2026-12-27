export type UserRole = 'user' | 'admin';

export type VacancyCategory =
  | 'ssc'
  | 'upsc'
  | 'banking'
  | 'railway'
  | 'police_defence'
  | 'state_psc'
  | 'teaching'
  | 'psu'
  | 'other';

export type VacancyStatus = 'draft' | 'approved' | 'rejected' | 'archived';

export type LifecycleStatus = 'upcoming' | 'open' | 'closing_soon' | 'closed';

export type ApplicationStatus =
  | 'saved'
  | 'applied'
  | 'admit_card'
  | 'exam_or_interview'
  | 'selected'
  | 'rejected';

export type ReservationCategory = 'general' | 'obc_ncl' | 'sc' | 'st' | 'ews';

export type GenderType = 'male' | 'female' | 'other';

export type EducationLevel =
  | '10th'
  | '12th'
  | 'iti'
  | 'diploma'
  | 'graduate'
  | 'post_graduate'
  | 'doctorate'
  | 'other';

export type SourceKind = 'official' | 'discovery_only';

export type NotificationType =
  | 'deadline_3d'
  | 'deadline_immediate'
  | 'applications_open'
  | 'admit_card'
  | 'exam_date'
  | 'result_date'
  | 'date_change'
  | 'corrigendum'
  | 'source_alert';

export type DeliveryChannel = 'in_app' | 'push' | 'email';
export type DeliveryStatus = 'pending' | 'sent' | 'failed' | 'skipped';
export type UpdateKind = 'extension' | 'corrigendum' | 'admit_card' | 'exam_date' | 'result';
export type IngestionRunStatus = 'running' | 'success' | 'partial' | 'failed';

export interface StateWiseVacancy {
  state: string;
  count: number | null;
  notes?: string | null;
}

export interface AgeRelaxations {
  obc_ncl?: number | null;
  sc?: number | null;
  st?: number | null;
  ews?: number | null;
  pwbd?: number | null;
  ex_serviceman?: number | null;
  notes?: string | null;
}

export interface PhysicalStandardRule {
  gender: GenderType | 'all';
  category: ReservationCategory | 'all';
  height_cm: number | null;
  weight_kg: number | null;
  chest_unexpanded_cm: number | null;
  chest_expanded_cm: number | null;
  notes?: string | null;
}

export interface FeeDetails {
  general?: string | null;
  obc_ncl?: string | null;
  ews?: string | null;
  sc?: string | null;
  st?: string | null;
  female?: string | null;
  pwbd?: string | null;
  notes?: string | null;
}

export interface InterviewRound {
  round: string;
  at: string; // ISO string
  notes?: string | null;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface EligibilityProfile {
  user_id: string;
  date_of_birth: string | null;
  gender: GenderType | null;
  category: ReservationCategory | null;
  is_pwbd: boolean;
  is_ex_serviceman: boolean;
  domicile_state: string | null;
  education_level: EducationLevel | null;
  education_stream: string | null;
  education_percentage: number | null;
  languages: string[];
  height_cm: number | null;
  weight_kg: number | null;
  chest_unexpanded_cm: number | null;
  chest_expanded_cm: number | null;
  updated_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  push_enabled: boolean;
  email_enabled: boolean;
  updated_at: string;
}

export interface SourceRecord {
  id: string;
  slug: string;
  name: string;
  kind: SourceKind;
  category: VacancyCategory;
  sub_category: string | null;
  base_url: string;
  feed_url: string | null;
  parser_type: string;
  robots_checked_at: string | null;
  is_active: boolean;
  check_interval_hours: number;
  last_checked_at: string | null;
  last_success_at: string | null;
  last_item_count: number;
  consecutive_failures: number;
  consecutive_empty_runs: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface Vacancy {
  id: string;
  canonical_key: string;
  status: VacancyStatus;
  is_dummy: boolean;
  title: string;
  organisation: string;
  category: VacancyCategory;
  sub_category: string | null;
  description: string | null;
  total_vacancies: number | null;
  state_wise_vacancies: StateWiseVacancy[] | null;
  states: string[];
  apply_start_at: string | null;
  apply_end_at: string | null;
  fee_deadline_at: string | null;
  correction_start_at: string | null;
  correction_end_at: string | null;
  admit_card_date: string | null;
  admit_card_text: string | null;
  exam_date: string | null;
  exam_date_text: string | null;
  result_date: string | null;
  result_date_text: string | null;
  age_min: number | null;
  age_max: number | null;
  age_reference_date: string | null;
  age_relaxations: AgeRelaxations | null;
  education_levels: EducationLevel[];
  education_summary: string | null;
  education_streams: string[];
  min_percentage: number | null;
  local_languages: string[];
  gender_eligibility: GenderType[] | null;
  physical_standards: PhysicalStandardRule[] | null;
  fee_details: FeeDetails | null;
  selection_stages: string[];
  required_documents: string[];
  pay_level: string | null;
  location: string | null;
  notification_pdf_path: string | null;
  notification_pdf_url: string | null;
  official_apply_url: string | null;
  official_source_url: string | null;
  source_id: string | null;
  discovery_source_name: string | null;
  discovery_source_url: string | null;
  extraction_confidence: Record<string, unknown> | null;
  content_hash: string | null;
  last_verified_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface VacancyWithLifecycle extends Vacancy {
  lifecycle_status: LifecycleStatus;
  is_new: boolean;
}

export interface VacancyPost {
  id: string;
  vacancy_id: string;
  post_name: string;
  vacancy_count: number | null;
  age_min: number | null;
  age_max: number | null;
  education_levels: EducationLevel[];
  education_summary: string | null;
  pay_level: string | null;
  physical_standards: PhysicalStandardRule[] | null;
  notes: string | null;
  created_at: string;
}

export interface VacancyUpdate {
  id: string;
  vacancy_id: string;
  update_type: UpdateKind;
  title: string;
  summary: string | null;
  proposed_changes: Record<string, { old: unknown; new: unknown }>;
  source_url: string | null;
  pdf_url: string | null;
  pdf_path: string | null;
  content_hash: string;
  status: VacancyStatus;
  detected_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
}

export interface IngestionRun {
  id: string;
  source_id: string | null;
  started_at: string;
  finished_at: string | null;
  status: IngestionRunStatus;
  items_found: number;
  drafts_created: number;
  updates_created: number;
  duplicates_skipped: number;
  error_message: string | null;
  triggered_by: 'cron' | 'admin';
}

export interface ApplicationRecord {
  id: string;
  user_id: string;
  vacancy_id: string;
  status: ApplicationStatus;
  application_number: string | null;
  applied_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  vacancy?: VacancyWithLifecycle | Vacancy | null;
}

export interface CustomJob {
  id: string;
  user_id: string;
  company: string;
  role: string;
  job_url: string | null;
  location: string | null;
  salary: string | null;
  apply_deadline_at: string | null;
  applied_date: string | null;
  interview_dates: InterviewRound[];
  contact_person: string | null;
  notes: string | null;
  resume_version: string | null;
  custom_status: string;
  is_applied: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  vacancy_id: string | null;
  custom_job_id: string | null;
  action_url: string | null;
  metadata: Record<string, unknown>;
  dedupe_key: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}
