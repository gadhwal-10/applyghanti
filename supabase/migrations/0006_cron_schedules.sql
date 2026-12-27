-- ApplyGhanti Migration 0006: Scheduled Jobs (pg_cron + pg_net)
-- Requires enabling pg_cron and pg_net in Supabase Dashboard -> Database -> Extensions
-- and storing two secrets in Supabase Vault before uncommenting/scheduling:
--   select vault.create_secret('https://<PROJECT_REF>.supabase.co', 'project_url');
--   select vault.create_secret('<CRON_SECRET>', 'cron_secret');

create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- Helper function to invoke an Edge Function with CRON_SECRET from Vault
create or replace function public.invoke_scheduled_function(function_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'project_url'
  limit 1;

  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'cron_secret'
  limit 1;

  if v_url is null or v_secret is null then
    raise notice 'Vault secrets project_url / cron_secret not configured; skipping %', function_name;
    return;
  end if;

  perform net.http_post(
    url := v_url || '/functions/v1/' || function_name,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_secret
    ),
    body := jsonb_build_object('triggered_by', 'cron', 'scheduled_at', now())
  );
end;
$$;

-- Note: pg_cron uses UTC.
-- 00:30 UTC = 06:00 IST | 06:30 UTC = 12:00 IST | 12:30 UTC = 18:00 IST | 16:30 UTC = 22:00 IST
select cron.schedule(
  'applyghanti-collect-vacancies',
  '30 0,6,12,16 * * *',
  $$ select public.invoke_scheduled_function('collect-vacancies'); $$
);

-- Dispatch deadline/event/source notifications every 30 minutes
select cron.schedule(
  'applyghanti-dispatch-notifications',
  '*/30 * * * *',
  $$ select public.invoke_scheduled_function('dispatch-notifications'); $$
);
