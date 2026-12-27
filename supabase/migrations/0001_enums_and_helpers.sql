-- ApplyGhanti Migration 0001: Extensions, Enums, and Helper Functions
-- All timestamps are stored as timestamptz (UTC).
-- Display, deadlines, and "3 days left" calculations use IST (Asia/Kolkata).

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ─── Enums ───────────────────────────────────────────────────────────────────

do $$ begin
  create type public.user_role as enum ('user', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.vacancy_category as enum (
    'ssc',
    'upsc',
    'banking',
    'railway',
    'police_defence',
    'state_psc',
    'teaching',
    'psu',
    'other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.vacancy_status as enum ('draft', 'approved', 'rejected', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.application_status as enum (
    'saved',
    'applied',
    'admit_card',
    'exam_or_interview',
    'selected',
    'rejected'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.reservation_category as enum (
    'general',
    'obc_ncl',
    'sc',
    'st',
    'ews'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.gender_type as enum ('male', 'female', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.education_level as enum (
    '10th',
    '12th',
    'iti',
    'diploma',
    'graduate',
    'post_graduate',
    'doctorate',
    'other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.source_kind as enum ('official', 'discovery_only');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_type as enum (
    'deadline_3d',
    'deadline_immediate',
    'applications_open',
    'admit_card',
    'exam_date',
    'result_date',
    'date_change',
    'corrigendum',
    'source_alert'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_channel as enum ('in_app', 'push', 'email');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_status as enum ('pending', 'sent', 'failed', 'skipped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.update_kind as enum (
    'extension',
    'corrigendum',
    'admit_card',
    'exam_date',
    'result'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ingestion_run_status as enum ('running', 'success', 'partial', 'failed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ingestion_item_status as enum (
    'processed',
    'skipped_duplicate',
    'unverified_lead',
    'failed'
  );
exception when duplicate_object then null; end $$;

-- ─── Generic Helpers ─────────────────────────────────────────────────────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.ist_date(ts timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (ts at time zone 'Asia/Kolkata')::date;
$$;

create or replace function public.ist_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;
