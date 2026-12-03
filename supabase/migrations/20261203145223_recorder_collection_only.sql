-- Recorder role is collection-only. A narrowly scoped status RPC replaces direct history reads.
create function waste_private.recording_period_status(p_location_id uuid,p_business_date date)
returns table(id uuid,period text,zero_waste boolean,submitted_at timestamptz,checkpoint_at_snapshot time)
language plpgsql stable security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_admin boolean; v_manager boolean;
begin
 if v_uid is null or not exists(select 1 from auth.users u where u.id=v_uid and not u.is_anonymous and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())) then
  raise exception 'Sign in with an authorized study account.' using errcode='42501';
 end if;
 select exists(select 1 from public.study_admins a where a.user_id=v_uid) into v_admin;
 select exists(select 1 from public.location_memberships m where m.user_id=v_uid and m.location_id=p_location_id and m.active and m.role='manager') into v_manager;
 if not (v_admin or v_manager or exists(select 1 from public.location_memberships m where m.user_id=v_uid and m.location_id=p_location_id and m.active and m.role='recorder')) then
  raise exception 'Location access required.' using errcode='42501';
 end if;
 return query select case when v_admin or v_manager then l.id else null::uuid end,l.period,l.zero_waste,l.submitted_at,l.checkpoint_at_snapshot from public.waste_logs l where l.location_id=p_location_id and l.business_date=p_business_date order by l.period;
end
$function$;
create function public.recording_period_status(p_location_id uuid,p_business_date date)
returns table(id uuid,period text,zero_waste boolean,submitted_at timestamptz,checkpoint_at_snapshot time)
language sql stable security invoker set search_path=''
as $function$ select * from waste_private.recording_period_status(p_location_id,p_business_date) $function$;
revoke all on function public.recording_period_status(uuid,date),waste_private.recording_period_status(uuid,date) from public,anon,authenticated;
grant execute on function public.recording_period_status(uuid,date),waste_private.recording_period_status(uuid,date) to authenticated;
alter policy waste_logs_read on public.waste_logs using (
 exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or
 exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active and m.role='manager' and m.location_id=waste_logs.location_id)
);
alter policy product_costs_read on public.product_costs using (
 exists(select 1 from public.study_admins a where a.user_id=(select auth.uid())) or
 exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active and m.role='manager')
);
-- waste_entries and correction_history inherit visibility through the waste_logs SELECT policy.
