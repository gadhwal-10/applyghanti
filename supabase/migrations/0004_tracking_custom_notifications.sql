-- ApplyGhanti Migration 0004: Applications Tracking, Custom Jobs & Notifications

-- Government vacancy application tracking (NO password column by design)
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  vacancy_id uuid not null references public.vacancies (id) on delete cascade,
  status public.application_status not null default 'saved',
  application_number text,
  applied_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, vacancy_id)
);

create trigger trg_applications_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

create index if not exists idx_applications_user_status
  on public.applications (user_id, status);

create index if not exists idx_applications_vacancy
  on public.applications (vacancy_id);

-- Private custom jobs (corporate, private, internship, unlisted roles)
create table if not exists public.custom_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  company text not null,
  role text not null,
  job_url text,
  location text,
  salary text,
  apply_deadline_at timestamptz,
  applied_date date,
  -- JSON array: [{ "round": "OA", "at": "2026-12-28T10:00:00+05:30", "notes": "HackerRank" }]
  interview_dates jsonb not null default '[]'::jsonb,
  contact_person text,
  notes text,
  resume_version text,
  custom_status text not null default 'Saved',
  is_applied boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_custom_jobs_updated_at
  before update on public.custom_jobs
  for each row execute function public.set_updated_at();

create index if not exists idx_custom_jobs_user_archived_deadline
  on public.custom_jobs (user_id, is_archived, apply_deadline_at);

-- In-app Notification Centre (strictly deduplicated per user + dedupe_key)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text not null,
  vacancy_id uuid references public.vacancies (id) on delete cascade,
  custom_job_id uuid references public.custom_jobs (id) on delete cascade,
  action_url text,
  metadata jsonb not null default '{}'::jsonb,
  dedupe_key text not null,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create index if not exists idx_notifications_user_read_created
  on public.notifications (user_id, is_read, created_at desc);

-- Per-channel delivery state prevents duplicate push/email on retries
create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  channel public.delivery_channel not null,
  status public.delivery_status not null default 'pending',
  provider_id text,
  error_message text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (notification_id, channel)
);

-- Queue an immediate deadline reminder when a user saves a vacancy/custom job
-- with <= 3 days left (IST) and not yet marked applied.
create or replace function public.enqueue_immediate_vacancy_deadline_alert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rec record;
  v_end_ist_date date;
  v_dedupe text;
  v_deadline_label text;
begin
  if new.status <> 'saved' then
    return new;
  end if;

  select id, title, organisation, apply_end_at, official_apply_url
  into v_rec
  from public.vacancies
  where id = new.vacancy_id
    and status = 'approved';

  if v_rec.apply_end_at is null then
    return new;
  end if;

  if v_rec.apply_end_at >= now() and v_rec.apply_end_at <= (now() + interval '3 days') then
    v_end_ist_date := (v_rec.apply_end_at at time zone 'Asia/Kolkata')::date;
    v_dedupe := 'deadline_immediate:vacancy:' || v_rec.id::text || ':' || v_end_ist_date::text;
    v_deadline_label := to_char(v_rec.apply_end_at at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST';

    insert into public.notifications (
      user_id, type, title, body, vacancy_id, action_url, metadata, dedupe_key
    )
    values (
      new.user_id,
      'deadline_immediate',
      'Closing soon: ' || v_rec.title,
      'Deadline is ' || v_deadline_label || '. You saved this within 3 days of closing and have not marked it Applied yet.',
      v_rec.id,
      v_rec.official_apply_url,
      jsonb_build_object(
        'deadline_ist', v_deadline_label,
        'organisation', v_rec.organisation,
        'official_apply_url', v_rec.official_apply_url
      ),
      v_dedupe
    )
    on conflict (user_id, dedupe_key) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_app_immediate_deadline on public.applications;
create trigger trg_app_immediate_deadline
  after insert on public.applications
  for each row execute function public.enqueue_immediate_vacancy_deadline_alert();

create or replace function public.enqueue_immediate_custom_job_deadline_alert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_end_ist_date date;
  v_dedupe text;
  v_deadline_label text;
begin
  if new.is_applied or new.is_archived or new.apply_deadline_at is null then
    return new;
  end if;

  if new.apply_deadline_at >= now() and new.apply_deadline_at <= (now() + interval '3 days') then
    v_end_ist_date := (new.apply_deadline_at at time zone 'Asia/Kolkata')::date;
    v_dedupe := 'deadline_immediate:custom:' || new.id::text || ':' || v_end_ist_date::text;
    v_deadline_label := to_char(new.apply_deadline_at at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST';

    insert into public.notifications (
      user_id, type, title, body, custom_job_id, action_url, metadata, dedupe_key
    )
    values (
      new.user_id,
      'deadline_immediate',
      'Closing soon: ' || new.role || ' at ' || new.company,
      'Deadline is ' || v_deadline_label || '. You have not marked this job Applied yet.',
      new.id,
      new.job_url,
      jsonb_build_object(
        'deadline_ist', v_deadline_label,
        'company', new.company,
        'job_url', new.job_url
      ),
      v_dedupe
    )
    on conflict (user_id, dedupe_key) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_custom_job_immediate_deadline on public.custom_jobs;
create trigger trg_custom_job_immediate_deadline
  after insert on public.custom_jobs
  for each row execute function public.enqueue_immediate_custom_job_deadline_alert();
