-- ApplyGhanti Migration 0003: Sources, Government Vacancies, Posts, Updates & Ingestion Logs

create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  kind public.source_kind not null,
  category public.vacancy_category not null,
  -- Keeps 'railway_rrb' and 'gramin_bank_rrb' unmistakably distinct
  sub_category text,
  base_url text not null,
  feed_url text,
  parser_type text not null,
  robots_checked_at timestamptz,
  is_active boolean not null default true,
  check_interval_hours integer not null default 6 check (check_interval_hours >= 1),
  last_checked_at timestamptz,
  last_success_at timestamptz,
  last_item_count integer not null default 0,
  consecutive_failures integer not null default 0,
  consecutive_empty_runs integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_sources_updated_at
  before update on public.sources
  for each row execute function public.set_updated_at();

-- Seed default official + discovery sources (idempotent)
insert into public.sources (slug, name, kind, category, sub_category, base_url, feed_url, parser_type, is_active, check_interval_hours)
values
  ('ssc', 'Staff Selection Commission (SSC)', 'official', 'ssc', 'ssc', 'https://ssc.gov.in', 'https://ssc.gov.in/home/notice-board', 'ssc', true, 6),
  ('upsc', 'Union Public Service Commission (UPSC)', 'official', 'upsc', 'upsc', 'https://upsc.gov.in', 'https://upsc.gov.in/whats-new', 'upsc', true, 6),
  ('ibps', 'Institute of Banking Personnel Selection (IBPS)', 'official', 'banking', 'ibps_banking', 'https://www.ibps.in', 'https://www.ibps.in/', 'ibps', true, 6),
  ('ibps_rrb', 'IBPS RRB — Gramin Bank (Office Assistant, Scale I/II/III)', 'official', 'banking', 'gramin_bank_rrb', 'https://www.ibps.in', 'https://www.ibps.in/index.php/rural-bank-xiv/', 'ibps_rrb', true, 6),
  ('rrb_railway', 'Railway Recruitment Boards (Railway RRB)', 'official', 'railway', 'railway_rrb', 'https://www.rrbcdg.gov.in', 'https://www.rrbcdg.gov.in/', 'rrb_railway', true, 6),
  ('freejobalert', 'FreeJobAlert.com (Discovery Only)', 'discovery_only', 'other', null, 'https://www.freejobalert.com', 'https://www.freejobalert.com/government-jobs/', 'freejobalert_discovery', true, 6)
on conflict (slug) do nothing;

create table if not exists public.vacancies (
  id uuid primary key default gen_random_uuid(),
  canonical_key text not null unique,
  status public.vacancy_status not null default 'draft',
  is_dummy boolean not null default false,

  -- Core info
  title text not null,
  organisation text not null,
  category public.vacancy_category not null,
  -- Explicitly separates 'railway_rrb' vs 'gramin_bank_rrb' etc.
  sub_category text,
  description text,
  total_vacancies integer check (total_vacancies is null or total_vacancies >= 0),
  -- JSON array: [{ "state": "Uttar Pradesh", "count": 1200, "notes": "..." }]
  state_wise_vacancies jsonb,
  states text[] not null default '{}',

  -- Important Dates (stored UTC, interpreted/displayed in IST)
  apply_start_at timestamptz,
  apply_end_at timestamptz,
  fee_deadline_at timestamptz,
  correction_start_at timestamptz,
  correction_end_at timestamptz,
  admit_card_date date,
  admit_card_text text,
  exam_date date,
  exam_date_text text,
  result_date date,
  result_date_text text,

  -- Eligibility Rules (null = Check notification; never guess)
  age_min integer check (age_min is null or age_min >= 14),
  age_max integer check (age_max is null or age_max <= 80),
  age_reference_date date,
  -- JSON object: { "obc_ncl": 3, "sc": 5, "st": 5, "ews": 0, "pwbd": 10, "ex_serviceman": 3, "notes": "..." }
  age_relaxations jsonb,
  education_levels public.education_level[] not null default '{}',
  education_summary text,
  education_streams text[] not null default '{}',
  min_percentage numeric(5, 2) check (min_percentage is null or (min_percentage >= 0 and min_percentage <= 100)),
  local_languages text[] not null default '{}',
  gender_eligibility public.gender_type[],
  -- JSON array: [{ "gender": "male", "category": "general", "height_cm": 170, "weight_kg": null, "chest_unexpanded_cm": 80, "chest_expanded_cm": 85, "notes": null }]
  physical_standards jsonb,

  -- Fees, Process & Pay
  -- JSON object: { "general": "100", "obc_ncl": "100", "ews": "100", "sc": "0", "st": "0", "female": "0", "pwbd": "0", "notes": "..." }
  fee_details jsonb,
  selection_stages text[] not null default '{}',
  required_documents text[] not null default '{}',
  pay_level text,
  location text,

  -- Links & Provenance
  notification_pdf_path text,
  notification_pdf_url text,
  official_apply_url text,
  official_source_url text,
  source_id uuid references public.sources (id) on delete set null,
  discovery_source_name text,
  discovery_source_url text,
  extraction_confidence jsonb,
  content_hash text,
  last_verified_at timestamptz,

  -- Review & Audit
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_vacancies_updated_at
  before update on public.vacancies
  for each row execute function public.set_updated_at();

create index if not exists idx_vacancies_status_end
  on public.vacancies (status, apply_end_at);

create index if not exists idx_vacancies_category_sub
  on public.vacancies (category, sub_category);

create index if not exists idx_vacancies_states_gin
  on public.vacancies using gin (states);

create index if not exists idx_vacancies_education_gin
  on public.vacancies using gin (education_levels);

create index if not exists idx_vacancies_search_fts
  on public.vacancies using gin (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(organisation, '') || ' ' || coalesce(description, ''))
  );

create table if not exists public.vacancy_posts (
  id uuid primary key default gen_random_uuid(),
  vacancy_id uuid not null references public.vacancies (id) on delete cascade,
  post_name text not null,
  vacancy_count integer check (vacancy_count is null or vacancy_count >= 0),
  age_min integer,
  age_max integer,
  education_levels public.education_level[] not null default '{}',
  education_summary text,
  pay_level text,
  physical_standards jsonb,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_vacancy_posts_vacancy
  on public.vacancy_posts (vacancy_id);

create table if not exists public.vacancy_updates (
  id uuid primary key default gen_random_uuid(),
  vacancy_id uuid not null references public.vacancies (id) on delete cascade,
  update_type public.update_kind not null,
  title text not null,
  summary text,
  -- JSON object: { "apply_end_at": { "old": "...", "new": "..." } }
  proposed_changes jsonb not null default '{}'::jsonb,
  source_url text,
  pdf_url text,
  pdf_path text,
  content_hash text not null unique,
  status public.vacancy_status not null default 'draft',
  detected_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz
);

create index if not exists idx_vacancy_updates_vacancy_status
  on public.vacancy_updates (vacancy_id, status);

create table if not exists public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.sources (id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status public.ingestion_run_status not null default 'running',
  items_found integer not null default 0,
  drafts_created integer not null default 0,
  updates_created integer not null default 0,
  duplicates_skipped integer not null default 0,
  error_message text,
  triggered_by text not null default 'cron' check (triggered_by in ('cron', 'admin'))
);

create index if not exists idx_ingestion_runs_source_started
  on public.ingestion_runs (source_id, started_at desc);

create table if not exists public.ingestion_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.sources (id) on delete set null,
  external_url text not null,
  content_hash text not null,
  status public.ingestion_item_status not null,
  vacancy_id uuid references public.vacancies (id) on delete set null,
  vacancy_update_id uuid references public.vacancy_updates (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  unique (source_id, external_url, content_hash)
);

-- View that derives dynamic IST lifecycle state for approved vacancies
create or replace view public.vacancies_with_lifecycle
with (security_invoker = true) as
select
  v.*,
  case
    when v.apply_start_at is not null and now() < v.apply_start_at then 'upcoming'
    when v.apply_end_at is not null and now() > v.apply_end_at then 'closed'
    when v.apply_end_at is not null and v.apply_end_at <= (now() + interval '3 days') then 'closing_soon'
    else 'open'
  end as lifecycle_status,
  coalesce(v.approved_at >= (now() - interval '3 days'), false) as is_new
from public.vacancies v
where v.status = 'approved';
