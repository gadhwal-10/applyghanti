-- ApplyGhanti Migration 0005: Row-Level Security & Storage Policies

alter table public.profiles enable row level security;
alter table public.eligibility_profiles enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_tokens enable row level security;
alter table public.auth_rate_limits enable row level security;
alter table public.sources enable row level security;
alter table public.vacancies enable row level security;
alter table public.vacancy_posts enable row level security;
alter table public.vacancy_updates enable row level security;
alter table public.ingestion_runs enable row level security;
alter table public.ingestion_items enable row level security;
alter table public.applications enable row level security;
alter table public.custom_jobs enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_deliveries enable row level security;

-- ─── profiles ────────────────────────────────────────────────────────────────
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ─── eligibility_profiles (strictly private; even admins cannot read others) ─
create policy "eligibility_select_own"
  on public.eligibility_profiles for select
  using (auth.uid() = user_id);

create policy "eligibility_insert_own"
  on public.eligibility_profiles for insert
  with check (auth.uid() = user_id);

create policy "eligibility_update_own"
  on public.eligibility_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "eligibility_delete_own"
  on public.eligibility_profiles for delete
  using (auth.uid() = user_id);

-- ─── notification_preferences ────────────────────────────────────────────────
create policy "notif_prefs_select_own"
  on public.notification_preferences for select
  using (auth.uid() = user_id);

create policy "notif_prefs_insert_own"
  on public.notification_preferences for insert
  with check (auth.uid() = user_id);

create policy "notif_prefs_update_own"
  on public.notification_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── push_tokens ─────────────────────────────────────────────────────────────
create policy "push_tokens_manage_own"
  on public.push_tokens for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── auth_rate_limits (no client policies; service_role only) ───────────────

-- ─── sources (admin only) ────────────────────────────────────────────────────
create policy "sources_admin_all"
  on public.sources for all
  using (public.is_admin())
  with check (public.is_admin());

-- ─── vacancies (public read for approved; admin full CRUD) ───────────────────
create policy "vacancies_read_approved_or_admin"
  on public.vacancies for select
  using (status = 'approved' or public.is_admin());

create policy "vacancies_admin_insert"
  on public.vacancies for insert
  with check (public.is_admin());

create policy "vacancies_admin_update"
  on public.vacancies for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "vacancies_admin_delete"
  on public.vacancies for delete
  using (public.is_admin());

-- ─── vacancy_posts ───────────────────────────────────────────────────────────
create policy "vacancy_posts_read_approved_or_admin"
  on public.vacancy_posts for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.vacancies v
      where v.id = vacancy_posts.vacancy_id
        and v.status = 'approved'
    )
  );

create policy "vacancy_posts_admin_all"
  on public.vacancy_posts for all
  using (public.is_admin())
  with check (public.is_admin());

-- ─── vacancy_updates ─────────────────────────────────────────────────────────
create policy "vacancy_updates_read_approved_or_admin"
  on public.vacancy_updates for select
  using (status = 'approved' or public.is_admin());

create policy "vacancy_updates_admin_all"
  on public.vacancy_updates for all
  using (public.is_admin())
  with check (public.is_admin());

-- ─── ingestion logs (admin read only) ────────────────────────────────────────
create policy "ingestion_runs_admin_select"
  on public.ingestion_runs for select
  using (public.is_admin());

create policy "ingestion_items_admin_select"
  on public.ingestion_items for select
  using (public.is_admin());

-- ─── applications (strictly private) ─────────────────────────────────────────
create policy "applications_manage_own"
  on public.applications for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── custom_jobs (strictly private) ──────────────────────────────────────────
create policy "custom_jobs_manage_own"
  on public.custom_jobs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── notifications ───────────────────────────────────────────────────────────
create policy "notifications_select_own"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "notifications_update_read_own"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "notifications_delete_own"
  on public.notifications for delete
  using (auth.uid() = user_id);

-- ─── notification_deliveries ─────────────────────────────────────────────────
create policy "deliveries_select_own"
  on public.notification_deliveries for select
  using (
    exists (
      select 1 from public.notifications n
      where n.id = notification_deliveries.notification_id
        and n.user_id = auth.uid()
    )
  );

-- ─── Storage Bucket: vacancy-pdfs ────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vacancy-pdfs', 'vacancy-pdfs', false, 26214400, array['application/pdf'])
on conflict (id) do nothing;

create policy "vacancy_pdfs_read_approved_or_admin"
  on storage.objects for select
  using (
    bucket_id = 'vacancy-pdfs'
    and (
      public.is_admin()
      or exists (
        select 1 from public.vacancies v
        where v.notification_pdf_path = storage.objects.name
          and v.status = 'approved'
      )
    )
  );

create policy "vacancy_pdfs_admin_write"
  on storage.objects for insert
  with check (bucket_id = 'vacancy-pdfs' and public.is_admin());

create policy "vacancy_pdfs_admin_update"
  on storage.objects for update
  using (bucket_id = 'vacancy-pdfs' and public.is_admin())
  with check (bucket_id = 'vacancy-pdfs' and public.is_admin());

create policy "vacancy_pdfs_admin_delete"
  on storage.objects for delete
  using (bucket_id = 'vacancy-pdfs' and public.is_admin());
