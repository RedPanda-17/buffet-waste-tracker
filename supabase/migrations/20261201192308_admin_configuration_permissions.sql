-- Allow only study administrators to maintain configuration. No deletes, waste writes or administrator promotion.
alter table public.schedule_exceptions add column active boolean not null default true;
-- Inactive exceptions remain stored; schedule resolution must ignore them.
create function waste_private.validate_location_timezone() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name=NEW.timezone) then
    raise exception 'Invalid time zone' using errcode='23514';
  end if;
  return NEW;
end $$;
revoke all on function waste_private.validate_location_timezone() from public, anon, authenticated;
create trigger validate_location_timezone before insert or update of timezone on public.locations
for each row execute function waste_private.validate_location_timezone();
grant insert (name,timezone,active), update (name,timezone,active) on public.locations to authenticated;
create policy locations_admin_insert on public.locations for insert to authenticated with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy locations_admin_update on public.locations for update to authenticated using (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
grant insert (name,active,sort_order), update (name,active,sort_order) on public.product_categories to authenticated;
create policy product_categories_admin_insert on public.product_categories for insert to authenticated with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy product_categories_admin_update on public.product_categories for update to authenticated using (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
grant insert (category_id,name,unit,count_label,active,sort_order), update (category_id,name,unit,count_label,active,sort_order) on public.products to authenticated;
create policy products_admin_insert on public.products for insert to authenticated with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy products_admin_update on public.products for update to authenticated using (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
grant insert (name,active,sort_order), update (name,active,sort_order) on public.waste_reasons to authenticated;
create policy waste_reasons_admin_insert on public.waste_reasons for insert to authenticated with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy waste_reasons_admin_update on public.waste_reasons for update to authenticated using (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
grant insert (location_id,iso_weekday,buffet_mode,lunch_at,midday_at,dinner_at), update (buffet_mode,lunch_at,midday_at,dinner_at) on public.weekly_schedules to authenticated;
create policy weekly_schedules_admin_insert on public.weekly_schedules for insert to authenticated with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy weekly_schedules_admin_update on public.weekly_schedules for update to authenticated using (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
grant insert (location_id,business_date,buffet_mode,lunch_at,midday_at,dinner_at,note,active), update (buffet_mode,lunch_at,midday_at,dinner_at,note,active) on public.schedule_exceptions to authenticated;
create policy schedule_exceptions_admin_insert on public.schedule_exceptions for insert to authenticated with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy schedule_exceptions_admin_update on public.schedule_exceptions for update to authenticated using (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
grant insert (location_id,user_id,role,active), update (role,active) on public.location_memberships to authenticated;
create policy location_memberships_admin_insert on public.location_memberships for insert to authenticated with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
create policy location_memberships_admin_update on public.location_memberships for update to authenticated using (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.study_admins a where a.user_id=(select auth.uid())));
