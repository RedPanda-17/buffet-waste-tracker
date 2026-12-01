-- Buffet Waste Tracker: initial database foundation.
-- No live records or users are seeded. Browser writes remain disabled.
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 150),
  timezone text not null default 'America/Chicago' check (length(btrim(timezone)) > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.study_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.location_memberships (
  location_id uuid not null references public.locations(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('recorder','manager')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (location_id,user_id)
);
create index location_memberships_user_idx on public.location_memberships(user_id,active,location_id);
create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 150),
  active boolean not null default true,
  sort_order integer not null default 0
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.product_categories(id),
  name text not null check (length(btrim(name)) between 1 and 150),
  unit text not null check (unit in ('lb','oz','count')),
  count_label text,
  active boolean not null default true,
  sort_order integer not null default 0,
  unique(category_id,name),
  check ((unit='count' and count_label is not null and length(btrim(count_label))>0) or (unit in ('lb','oz') and count_label is null))
);
create table public.waste_reasons (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 150),
  active boolean not null default true,
  sort_order integer not null default 0
);
-- ISO weekday 1=Monday, 7=Sunday. A missing schedule is unconfigured, not closed.
create table public.weekly_schedules (
  location_id uuid not null references public.locations(id),
  iso_weekday smallint not null check (iso_weekday between 1 and 7),
  buffet_mode text not null check (buffet_mode in ('split','all_day','closed')),
  lunch_at time,
  midday_at time,
  dinner_at time,
  primary key(location_id,iso_weekday),
  check (
    (buffet_mode='closed' and lunch_at is null and midday_at is null and dinner_at is null)
    or (buffet_mode='split' and lunch_at is not null and midday_at is null and dinner_at is not null and lunch_at<dinner_at)
    or (buffet_mode='all_day' and lunch_at is not null and midday_at is not null and dinner_at is not null and lunch_at<midday_at and midday_at<dinner_at)
  )
);
-- A date-specific row replaces that weekday's schedule, including closures.
create table public.schedule_exceptions (
  location_id uuid not null references public.locations(id),
  business_date date not null,
  buffet_mode text not null check (buffet_mode in ('split','all_day','closed')),
  lunch_at time,
  midday_at time,
  dinner_at time,
  note text not null check(length(btrim(note))>0),
  primary key(location_id,business_date),
  check (
    (buffet_mode='closed' and lunch_at is null and midday_at is null and dinner_at is null)
    or (buffet_mode='split' and lunch_at is not null and midday_at is null and dinner_at is not null and lunch_at<dinner_at)
    or (buffet_mode='all_day' and lunch_at is not null and midday_at is not null and dinner_at is not null and lunch_at<midday_at and midday_at<dinner_at)
  )
);
create table public.waste_logs (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id),
  business_date date not null,
  period text not null check(period in ('lunch','midday','dinner')),
  location_name_snapshot text not null check(length(btrim(location_name_snapshot))>0),
  timezone_snapshot text not null check(length(btrim(timezone_snapshot))>0),
  buffet_mode_snapshot text not null check(buffet_mode_snapshot in ('split','all_day')),
  checkpoint_at_snapshot time not null,
  traffic_observation text not null check(traffic_observation in ('slower','as_expected','busier','unknown')),
  shortage_observation text not null check(shortage_observation in ('yes','no','unknown')),
  period_notes text not null check(length(btrim(period_notes)) between 1 and 5000),
  zero_waste boolean not null,
  submitted_by uuid references auth.users(id) on delete set null,
  submitted_at timestamptz not null default now(),
  unique(location_id,business_date,period),
  check(period<>'midday' or buffet_mode_snapshot='all_day')
);
create index waste_logs_submitter_idx on public.waste_logs(submitted_by);
create table public.waste_entries (
  id uuid primary key default gen_random_uuid(),
  log_id uuid not null references public.waste_logs(id),
  product_id uuid not null references public.products(id),
  category_name_snapshot text not null check(length(btrim(category_name_snapshot))>0),
  product_name_snapshot text not null check(length(btrim(product_name_snapshot))>0),
  unit_snapshot text not null check(unit_snapshot in ('lb','oz','count')),
  count_label_snapshot text,
  quantity numeric not null check(quantity>0 and quantity<=999999 and quantity=round(quantity,3)),
  reason_id uuid references public.waste_reasons(id),
  reason_name_snapshot text,
  check((unit_snapshot='count' and quantity=trunc(quantity) and count_label_snapshot is not null and length(btrim(count_label_snapshot))>0)
    or (unit_snapshot in ('lb','oz') and count_label_snapshot is null)),
  check((reason_id is null and reason_name_snapshot is null) or (reason_id is not null and reason_name_snapshot is not null and length(btrim(reason_name_snapshot))>0))
);
create index waste_entries_log_idx on public.waste_entries(log_id);
create index waste_entries_product_idx on public.waste_entries(product_id);
create index waste_entries_reason_idx on public.waste_entries(reason_id);
create table public.correction_history (
  id uuid primary key default gen_random_uuid(),
  log_id uuid not null references public.waste_logs(id),
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  correction_reason text not null check(length(btrim(correction_reason)) between 1 and 5000),
  before_values jsonb not null check(jsonb_typeof(before_values)='object'),
  after_values jsonb not null check(jsonb_typeof(after_values)='object'),
  check(before_values<>after_values)
);
create index correction_history_log_idx on public.correction_history(log_id);
create index correction_history_editor_idx on public.correction_history(changed_by);
-- Deferred integrity rule: zero means no item rows; nonzero means at least one.
-- Run at transaction end so future atomic submission can insert header and items together.
create schema if not exists waste_private;
revoke all on schema waste_private from public, anon, authenticated;
create function waste_private.assert_log_items() returns trigger
language plpgsql security invoker set search_path='' as $$
declare target_id uuid; old_id uuid; z boolean; n bigint;
begin
  if TG_TABLE_NAME='waste_logs' then
    target_id := NEW.id;
  else
    if TG_OP<>'INSERT' then old_id := OLD.log_id; end if;
    if TG_OP<>'DELETE' then target_id := NEW.log_id; end if;
  end if;
  for target_id in select distinct x from unnest(array[target_id,old_id]) as u(x) where x is not null loop
    select l.zero_waste into z from public.waste_logs l where l.id=target_id;
    if found then
      select count(*) into n from public.waste_entries e where e.log_id=target_id;
      if (z and n>0) or (not z and n=0) then
        raise exception 'Zero-waste flag does not match item records' using errcode='23514';
      end if;
    end if;
  end loop;
  return null;
end $$;
revoke all on function waste_private.assert_log_items() from public, anon, authenticated;
create constraint trigger waste_log_items_check after insert or update on public.waste_logs
deferrable initially deferred for each row execute function waste_private.assert_log_items();
create constraint trigger waste_entry_items_check after insert or update or delete on public.waste_entries
deferrable initially deferred for each row execute function waste_private.assert_log_items();
-- Explicit RLS and minimum grants, independent of project defaults.
alter table public.locations enable row level security;
revoke all on table public.locations from public, anon, authenticated;
grant select on table public.locations to authenticated;
alter table public.study_admins enable row level security;
revoke all on table public.study_admins from public, anon, authenticated;
grant select on table public.study_admins to authenticated;
alter table public.location_memberships enable row level security;
revoke all on table public.location_memberships from public, anon, authenticated;
grant select on table public.location_memberships to authenticated;
alter table public.product_categories enable row level security;
revoke all on table public.product_categories from public, anon, authenticated;
grant select on table public.product_categories to authenticated;
alter table public.products enable row level security;
revoke all on table public.products from public, anon, authenticated;
grant select on table public.products to authenticated;
alter table public.waste_reasons enable row level security;
revoke all on table public.waste_reasons from public, anon, authenticated;
grant select on table public.waste_reasons to authenticated;
alter table public.weekly_schedules enable row level security;
revoke all on table public.weekly_schedules from public, anon, authenticated;
grant select on table public.weekly_schedules to authenticated;
alter table public.schedule_exceptions enable row level security;
revoke all on table public.schedule_exceptions from public, anon, authenticated;
grant select on table public.schedule_exceptions to authenticated;
alter table public.waste_logs enable row level security;
revoke all on table public.waste_logs from public, anon, authenticated;
grant select on table public.waste_logs to authenticated;
alter table public.waste_entries enable row level security;
revoke all on table public.waste_entries from public, anon, authenticated;
grant select on table public.waste_entries to authenticated;
alter table public.correction_history enable row level security;
revoke all on table public.correction_history from public, anon, authenticated;
grant select on table public.correction_history to authenticated;
-- Authorization is database-managed, not user-editable profile metadata.
create policy study_admin_self on public.study_admins for select to authenticated
using (user_id=(select auth.uid()));
create policy memberships_read on public.location_memberships for select to authenticated
using (user_id=(select auth.uid()) or exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy locations_read on public.locations for select to authenticated
using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active and m.location_id=locations.id));
create policy weekly_schedules_read on public.weekly_schedules for select to authenticated
using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active and m.location_id=weekly_schedules.location_id));
create policy schedule_exceptions_read on public.schedule_exceptions for select to authenticated
using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active and m.location_id=schedule_exceptions.location_id));
create policy waste_logs_read on public.waste_logs for select to authenticated
using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active and m.location_id=waste_logs.location_id));
create policy product_categories_read on public.product_categories for select to authenticated
using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active));
create policy products_read on public.products for select to authenticated
using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active));
create policy waste_reasons_read on public.waste_reasons for select to authenticated
using (exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active));
create policy waste_entries_read on public.waste_entries for select to authenticated
using (exists(select 1 from public.waste_logs l where l.id=waste_entries.log_id));
create policy correction_history_read on public.correction_history for select to authenticated
using (exists(select 1 from public.waste_logs l where l.id=correction_history.log_id));
-- No browser INSERT, UPDATE, DELETE policies or grants until the authenticated write workflow.
