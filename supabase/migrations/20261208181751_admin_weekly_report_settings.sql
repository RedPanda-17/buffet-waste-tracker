create table public.weekly_report_settings (
 location_id uuid primary key references public.locations(id),
 enabled boolean not null default false,
 recipients text not null default '',
 constraint report_recipients_valid check (length(recipients)<=764 and (recipients='' or recipients ~ '^[^[:space:]<>,@]+@[^[:space:]<>,@]+\.[^[:space:]<>,@]+(,[^[:space:]<>,@]+@[^[:space:]<>,@]+\.[^[:space:]<>,@]+){0,2}$')),
 constraint report_enabled_recipient check (not enabled or recipients<>'')
);
alter table public.weekly_report_settings enable row level security;
revoke all on public.weekly_report_settings from public, anon, authenticated, service_role;
grant select, insert(location_id,enabled,recipients), update(enabled,recipients) on public.weekly_report_settings to authenticated;
grant select on public.weekly_report_settings to service_role;
create policy report_settings_admin_read on public.weekly_report_settings for select to authenticated using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy report_settings_admin_insert on public.weekly_report_settings for insert to authenticated with check (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy report_settings_admin_update on public.weekly_report_settings for update to authenticated using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create table public.weekly_report_test_attempts (
 id bigint generated always as identity primary key,
 location_id uuid not null references public.locations(id),
 attempted_at timestamptz not null default now()
);
alter table public.weekly_report_test_attempts enable row level security;
revoke all on public.weekly_report_test_attempts from public, anon, authenticated, service_role;
grant select,insert(location_id) on public.weekly_report_test_attempts to service_role;
create function public.reserve_weekly_report_test(p_location uuid) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(203012081);
 if (select count(*) from public.weekly_report_test_attempts where attempted_at >= (pg_catalog.date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')) >= 8 or exists(select 1 from public.weekly_report_test_attempts where location_id=p_location and attempted_at>now()-interval '2 minutes') then return false; end if;
 insert into public.weekly_report_test_attempts(location_id) values(p_location);
 return true;
end $$;
revoke all on function public.reserve_weekly_report_test(uuid) from public, anon, authenticated;
grant execute on function public.reserve_weekly_report_test(uuid) to service_role;
;
