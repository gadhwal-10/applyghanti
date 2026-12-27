-- ApplyGhanti Migration 0002: Profiles, Eligibility, Preferences, Push Tokens & Rate Limits

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null,
  role public.user_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Prevent any non-service-role user from escalating or modifying their role.
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
      raise exception 'Only server administration can modify user roles.';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_profiles_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- Admin check helper used by RLS policies
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  );
$$;

-- Optional eligibility profile (strictly user-controlled and deletable independently)
create table if not exists public.eligibility_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  date_of_birth date,
  gender public.gender_type,
  category public.reservation_category,
  is_pwbd boolean not null default false,
  is_ex_serviceman boolean not null default false,
  domicile_state text,
  education_level public.education_level,
  education_stream text,
  education_percentage numeric(5, 2) check (education_percentage is null or (education_percentage >= 0 and education_percentage <= 100)),
  languages text[] not null default '{}',
  height_cm numeric(5, 1) check (height_cm is null or (height_cm >= 80 and height_cm <= 250)),
  weight_kg numeric(5, 1) check (weight_kg is null or (weight_kg >= 20 and weight_kg <= 250)),
  chest_unexpanded_cm numeric(5, 1) check (chest_unexpanded_cm is null or (chest_unexpanded_cm >= 40 and chest_unexpanded_cm <= 160)),
  chest_expanded_cm numeric(5, 1) check (chest_expanded_cm is null or (chest_expanded_cm >= 40 and chest_expanded_cm <= 170)),
  updated_at timestamptz not null default now()
);

create trigger trg_eligibility_profiles_updated_at
  before update on public.eligibility_profiles
  for each row execute function public.set_updated_at();

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  push_enabled boolean not null default true,
  email_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger trg_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text not null unique,
  platform text not null check (platform in ('ios', 'android', 'web')),
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_push_tokens_user_active
  on public.push_tokens (user_id, is_active);

-- Service-role only rate limit tracking for auth endpoints
create table if not exists public.auth_rate_limits (
  key text primary key,
  attempts integer not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);

-- Provision profile and notification_preferences automatically on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    'user'
  )
  on conflict (id) do nothing;

  insert into public.notification_preferences (user_id, push_enabled, email_enabled)
  values (new.id, true, true)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
