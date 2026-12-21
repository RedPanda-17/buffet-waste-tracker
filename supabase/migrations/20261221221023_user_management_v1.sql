-- Additive user management; no operational records or existing account IDs changed.
create table public.account_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (length(btrim(display_name)) between 1 and 120),
 status text not null check (status in ('active','invited','temporary','inactive')),
 revision integer not null default 1 check (revision > 0),
 session_not_before timestamptz,
 updated_at timestamptz not null default now()
);
create table public.account_audit (
 id uuid primary key default gen_random_uuid(), actor_id uuid not null, target_id uuid not null,
 action text not null, previous_values jsonb not null, new_values jsonb not null,
 created_at timestamptz not null default now()
);
create index account_audit_target_idx on public.account_audit(target_id,created_at desc);
alter table public.account_profiles enable row level security;
alter table public.account_audit enable row level security;
revoke all on public.account_profiles,public.account_audit from public,anon,authenticated,service_role;
grant select,insert,update on public.account_profiles to service_role;
grant select,insert on public.account_audit to service_role;
create function waste_private.account_gate() returns text
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); p public.account_profiles%rowtype; sid uuid;
begin
 if uid is null then return 'signin_required'; end if;
 select * into p from public.account_profiles where user_id=uid;
 if found and p.status='inactive' then return 'inactive'; end if;
 if not exists(select 1 from auth.users u where u.id=uid and not u.is_anonymous
  and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())) then return 'signin_required'; end if;
 -- Legacy accounts keep existing access until managed.
 sid:=nullif(auth.jwt()->>'session_id','')::uuid;
 if p.user_id is null and sid is null then return 'active'; end if;
 if sid is null or not exists(select 1 from auth.sessions s where s.id=sid and s.user_id=uid
  and (p.session_not_before is null or s.created_at>=p.session_not_before)) then return 'signin_required'; end if;
 return coalesce(p.status,'active');
end $$;
revoke all on function waste_private.account_gate() from public,anon,authenticated;
grant execute on function waste_private.account_gate() to authenticated;
create function public.account_gate() returns text language sql stable security invoker set search_path='' as
$$ select waste_private.account_gate() $$;
revoke all on function public.account_gate() from public,anon,authenticated;
grant execute on function public.account_gate() to authenticated;
create policy account_admin_gate on public.study_admins as restrictive for select to authenticated
using ((select waste_private.account_gate())='active');
create policy account_membership_gate on public.location_memberships as restrictive for select to authenticated
using ((select waste_private.account_gate())='active');
-- All existing application policies traverse these tables or an RLS-filtered waste log.
revoke insert(location_id,user_id,role,active),update(role,active) on public.location_memberships from authenticated;
revoke insert,update,delete on public.location_memberships from authenticated;
drop policy location_memberships_admin_insert on public.location_memberships;
drop policy location_memberships_admin_update on public.location_memberships;
grant select on public.locations,public.study_admins to service_role;
grant select,insert,update on public.location_memberships to service_role;

-- Trusted server-only, transactional state/assignment update and audit.
create function public.apply_account_change(p_actor uuid,p_target uuid,p_revision integer,p_action text,p_name text,p_status text,p_assignments jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare old_profile public.account_profiles%rowtype; new_profile public.account_profiles%rowtype;
 before_json jsonb; after_json jsonb; next_status text; next_name text; cutoff timestamptz; next_revision integer;
begin
 if p_actor is null or p_target is null or p_revision is null or p_revision<0 or p_action is null
 or p_action not in ('create','edit','deactivate','temporary','invited','complete','email_reset') then
  raise exception 'Invalid account operation' using errcode='22023'; end if;
 if p_action='complete' then
  if p_actor<>p_target then raise exception 'Forbidden' using errcode='42501'; end if;
 elsif not exists(select 1 from public.study_admins where user_id=p_actor) then
  raise exception 'Forbidden' using errcode='42501'; end if;
 if exists(select 1 from public.study_admins where user_id=p_target) then raise exception 'Protected administrator' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_target::text,0));
 select * into old_profile from public.account_profiles where user_id=p_target;
 if coalesce(old_profile.revision,0)<>p_revision then raise exception 'Account changed; reload' using errcode='40001'; end if;
 if p_action='create' and p_revision<>0 then raise exception 'Account already managed' using errcode='23505'; end if;
 if p_action='complete' and coalesce(old_profile.status,'') not in ('invited','temporary') then raise exception 'Setup not pending' using errcode='42501'; end if;
 if p_action='email_reset' and old_profile.status='inactive' then raise exception 'Account inactive' using errcode='42501'; end if;
 if p_action not in ('create','edit') and p_assignments is not null then raise exception 'Invalid assignments' using errcode='22023'; end if;
 before_json:=jsonb_build_object('profile',to_jsonb(old_profile),'assignments',coalesce(
  (select jsonb_agg(jsonb_build_object('location_id',location_id,'role',role,'active',active) order by location_id)
   from public.location_memberships where user_id=p_target),'[]'::jsonb));
 next_name:=coalesce(nullif(btrim(p_name),''),old_profile.display_name,'Unnamed user');
 next_status:=case p_action when 'deactivate' then 'inactive' when 'temporary' then 'temporary' when 'invited' then 'invited'
  when 'complete' then 'active' else coalesce(old_profile.status,p_status) end;
 if next_status is null or next_status not in ('active','invited','temporary','inactive') then raise exception 'Invalid status' using errcode='22023'; end if;
 cutoff:=case when p_action in ('create','deactivate','temporary','invited','complete') then clock_timestamp() else old_profile.session_not_before end;
 if p_action in ('create','edit') then
  if p_assignments is null or jsonb_typeof(p_assignments)<>'array' or jsonb_array_length(p_assignments)>100 then raise exception 'Invalid assignments' using errcode='22023'; end if;
  if exists(select 1 from jsonb_to_recordset(p_assignments) as x(location_id uuid,role text)
    left join public.locations l on l.id=x.location_id where x.role is null or x.role not in ('manager','recorder') or l.id is null
    or (not l.active and not exists(select 1 from public.location_memberships m where m.user_id=p_target and m.location_id=l.id and m.active)))
    then raise exception 'Invalid location or role' using errcode='22023'; end if;
  if (select count(distinct x.location_id) from jsonb_to_recordset(p_assignments) as x(location_id uuid,role text))<>jsonb_array_length(p_assignments)
    then raise exception 'Duplicate location' using errcode='22023'; end if;
  if p_action='create' and jsonb_array_length(p_assignments)=0 then raise exception 'Assign restaurant' using errcode='22023'; end if;
  update public.location_memberships set active=false where user_id=p_target and active;
  insert into public.location_memberships(location_id,user_id,role,active)
   select x.location_id,p_target,x.role,true from jsonb_to_recordset(p_assignments) as x(location_id uuid,role text)
   on conflict(location_id,user_id) do update set role=excluded.role,active=true;
 end if;
 next_revision:=p_revision+1;
 insert into public.account_profiles(user_id,display_name,status,revision,session_not_before)
 values(p_target,next_name,next_status,next_revision,cutoff)
 on conflict(user_id) do update set display_name=excluded.display_name,status=excluded.status,revision=excluded.revision,
 session_not_before=excluded.session_not_before,updated_at=clock_timestamp() returning * into new_profile;
 after_json:=jsonb_build_object('profile',to_jsonb(new_profile),'assignments',coalesce(
  (select jsonb_agg(jsonb_build_object('location_id',location_id,'role',role,'active',active) order by location_id)
   from public.location_memberships where user_id=p_target),'[]'::jsonb));
 insert into public.account_audit(actor_id,target_id,action,previous_values,new_values) values(p_actor,p_target,p_action,before_json,after_json);
 return next_revision;
end $$;
revoke all on function public.apply_account_change(uuid,uuid,integer,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.apply_account_change(uuid,uuid,integer,text,text,text,jsonb) to service_role;
-- Gate currently executable privileged RPCs, preserving their live definitions.
CREATE OR REPLACE FUNCTION waste_private.correct_waste_log_v2(p_log_id uuid, p_expected_revision integer, p_traffic text, p_shortage text, p_notes text, p_zero_waste boolean, p_entries jsonb, p_reason text, p_factor_ids uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_uid uuid:=auth.uid(); v_log public.waste_logs%rowtype; v_entry public.waste_entries%rowtype;
 v_prod public.products%rowtype; v_category text; v_reason_name text; v_rid uuid; v_q numeric;
 v_item jsonb; v_snapshot jsonb; v_product_id uuid; v_seen uuid[]:='{}'; v_positive integer:=0; v_id uuid; v_keep uuid[]:='{}'; v_before jsonb; v_after jsonb; v_audit uuid;
begin
 if waste_private.account_gate()<>'active' then raise exception 'Account access restricted.' using errcode='42501'; end if;
 if v_uid is null or not exists(select 1 from auth.users u where u.id=v_uid and not u.is_anonymous and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())) then
   raise exception 'Sign in with an authorized study account.' using errcode='42501';
 end if;
 select l.* into v_log from public.waste_logs l where l.id=p_log_id and
 (exists(select 1 from public.study_admins a where a.user_id=v_uid) or exists(select 1 from public.location_memberships m where m.user_id=v_uid and m.location_id=l.location_id and m.active and m.role='manager')) for update;
 if not found then raise exception 'You cannot correct this submission.' using errcode='42501'; end if;
 if p_expected_revision is null or p_expected_revision<>(select count(*) from public.correction_history h where h.log_id=p_log_id) then
   raise exception 'This submission changed. Reload it before making a correction.' using errcode='40001';
 end if;
 if p_traffic is null or p_traffic not in ('slower','as_expected','busier','unknown') or p_shortage is null or p_shortage not in ('yes','no','unknown') or p_notes is null or length(btrim(p_notes)) not between 1 and 5000 or p_reason is null or length(btrim(p_reason)) not between 1 and 5000 then
   raise exception 'Complete the observations and correction reason.' using errcode='23514';
 end if;
 if p_entries is null or jsonb_typeof(p_entries)<>'array' or p_zero_waste is null then raise exception 'Invalid waste entries.' using errcode='23514'; end if;
 if jsonb_array_length(p_entries)>200 then raise exception 'Maximum 200 items.' using errcode='23514'; end if;
 if v_log.original_product_checklist is null then
   if p_zero_waste<>(jsonb_array_length(p_entries)=0) then raise exception 'Supply items or explicitly mark zero waste.' using errcode='23514'; end if;
 else
   if p_zero_waste or jsonb_array_length(p_entries)<>jsonb_array_length(v_log.original_product_checklist) then raise exception 'Complete the original product checklist with at least one positive quantity. Reload the page if necessary.' using errcode='23514'; end if;
 end if;
 select jsonb_build_object('log',to_jsonb(l),'entries',coalesce((select jsonb_agg(to_jsonb(e) order by e.id) from public.waste_entries e where e.log_id=p_log_id),'[]'::jsonb)) into v_before from public.waste_logs l where l.id=p_log_id;
 update public.waste_logs set traffic_observation=p_traffic,shortage_observation=p_shortage,period_notes=btrim(p_notes),zero_waste=p_zero_waste,period_factors=case when p_factor_ids is null then v_log.period_factors else waste_private.factor_snapshot(p_factor_ids,v_log.period_factors) end where id=p_log_id;
 for v_item in select value from jsonb_array_elements(p_entries) loop
   if jsonb_typeof(v_item)<>'object' or jsonb_typeof(v_item->'quantity') is distinct from 'number' then raise exception 'Every item requires a numeric quantity.' using errcode='23514'; end if;
   v_q:=(v_item->>'quantity')::numeric;
   if v_log.original_product_checklist is not null then
     v_product_id:=(v_item->>'product_id')::uuid;
     select value into v_snapshot from jsonb_array_elements(v_log.original_product_checklist) where value->>'product_id'=v_product_id::text;
     if not found or v_product_id=any(v_seen) then raise exception 'Each original product is required exactly once.' using errcode='23514'; end if;
     v_seen:=array_append(v_seen,v_product_id);
     if v_snapshot->>'unit_snapshot' is distinct from v_item->>'unit' or v_snapshot->>'count_label_snapshot' is distinct from v_item->>'count_label' then raise exception 'Use the original measurement unit.' using errcode='23514'; end if;
     if v_q<0 or v_q>999999 or v_q<>round(v_q,3) or (v_snapshot->>'unit_snapshot'='count' and v_q<>trunc(v_q)) then raise exception 'Invalid quantity for the original measurement unit.' using errcode='23514'; end if;
     if v_q=0 then continue; end if;
     v_positive:=v_positive+1;
     select * into v_entry from public.waste_entries where log_id=p_log_id and product_id=v_product_id;
     if found then
       v_id:=v_entry.id;
       update public.waste_entries set quantity=v_q where id=v_id;
     else
       insert into public.waste_entries(log_id,product_id,category_name_snapshot,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity)
       values(p_log_id,v_product_id,v_snapshot->>'category_name_snapshot',v_snapshot->>'product_name_snapshot',v_snapshot->>'unit_snapshot',v_snapshot->>'count_label_snapshot',v_q) returning id into v_id;
     end if;
     v_keep:=array_append(v_keep,v_id);
     continue;
   end if;
   v_id:=nullif(v_item->>'entry_id','')::uuid;
   v_rid:=null;
   if v_id is not null then
     select * into v_entry from public.waste_entries e where e.id=v_id and e.log_id=p_log_id;
     if not found or v_id=any(v_keep) then raise exception 'Invalid or repeated existing item.' using errcode='23514'; end if;
     if v_q<=0 or v_q>999999 or v_q<>round(v_q,3) or (v_entry.unit_snapshot='count' and v_q<>trunc(v_q)) then raise exception 'Invalid quantity for the original measurement unit.' using errcode='23514'; end if;
     v_rid:=v_entry.reason_id;
     if v_rid is not distinct from v_entry.reason_id then v_reason_name:=v_entry.reason_name_snapshot;
     elsif v_rid is null then v_reason_name:=null;
     else
       select r.name into v_reason_name from public.waste_reasons r where r.id=v_rid and r.active;
       if not found then raise exception 'Selected reason is unavailable.' using errcode='23514'; end if;
     end if;
     update public.waste_entries set quantity=v_q,reason_id=v_rid,reason_name_snapshot=v_reason_name where id=v_id;
   else
     select p.* into v_prod from public.products p join public.product_categories c on c.id=p.category_id where p.id=(v_item->>'product_id')::uuid and p.active and c.active;
     if not found then raise exception 'Selected product is unavailable.' using errcode='23514'; end if;
     if v_prod.unit is distinct from v_item->>'unit' or v_prod.count_label is distinct from v_item->>'count_label' then raise exception 'Measurement unit changed; reload the catalog.' using errcode='23514'; end if;
     if v_q<=0 or v_q>999999 or v_q<>round(v_q,3) or (v_prod.unit='count' and v_q<>trunc(v_q)) then raise exception 'Invalid quantity.' using errcode='23514'; end if;
     select c.name into v_category from public.product_categories c where c.id=v_prod.category_id;
     v_reason_name:=null;
     if v_rid is not null then
       select r.name into v_reason_name from public.waste_reasons r where r.id=v_rid and r.active;
       if not found then raise exception 'Selected reason is unavailable.' using errcode='23514'; end if;
     end if;
     insert into public.waste_entries(log_id,product_id,category_name_snapshot,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity,reason_id,reason_name_snapshot)
     values(p_log_id,v_prod.id,v_category,v_prod.name,v_prod.unit,v_prod.count_label,v_q,v_rid,v_reason_name) returning id into v_id;
   end if;
   v_keep:=array_append(v_keep,v_id);
 end loop;
 if v_log.original_product_checklist is not null and v_positive=0 then raise exception 'At least one product must have recorded waste. Contact the study administrator for genuine zero waste.' using errcode='23514'; end if;
 delete from public.waste_entries e where e.log_id=p_log_id and not(e.id=any(v_keep));
 select jsonb_build_object('log',to_jsonb(l),'entries',coalesce((select jsonb_agg(to_jsonb(e) order by e.id) from public.waste_entries e where e.log_id=p_log_id),'[]'::jsonb)) into v_after from public.waste_logs l where l.id=p_log_id;
 if v_before=v_after then raise exception 'No changes to save.' using errcode='23514'; end if;
 insert into public.correction_history(log_id,changed_by,correction_reason,before_values,after_values)
 values(p_log_id,v_uid,btrim(p_reason),v_before,v_after) returning id into v_audit;
 return v_audit;
end $function$;

CREATE OR REPLACE FUNCTION waste_private.recording_period_status(p_location_id uuid, p_business_date date)
 RETURNS TABLE(id uuid, period text, zero_waste boolean, submitted_at timestamp with time zone, checkpoint_at_snapshot time without time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid(); v_admin boolean; v_manager boolean;
begin
 if waste_private.account_gate()<>'active' then raise exception 'Account access restricted.' using errcode='42501'; end if;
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

CREATE OR REPLACE FUNCTION waste_private.submit_waste_log_v3(p_location_id uuid, p_business_date date, p_period text, p_traffic text, p_shortage text, p_notes text, p_zero_waste boolean, p_entries jsonb, p_factor_ids uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid := auth.uid();
 loc public.locations%rowtype;
 mode text; lunch time; midday time; dinner time; checkpoint time;
 new_id uuid; item jsonb; prod public.products%rowtype; category text; reason public.waste_reasons%rowtype;
 q numeric; rid uuid; checklist jsonb:='[]'::jsonb; seen uuid[]:='{}'::uuid[]; expected uuid[]; positive_count integer:=0;
begin
 if waste_private.account_gate()<>'active' then raise exception 'Account access restricted.' using errcode='42501'; end if;
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and not u.is_anonymous and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())) then
   raise exception 'Sign in with an authorized study account.' using errcode='42501';
 end if;
 if not (exists(select 1 from public.study_admins a where a.user_id=uid)
   or exists(select 1 from public.location_memberships m where m.user_id=uid and m.location_id=p_location_id and m.active and m.role in ('manager','recorder'))) then
   raise exception 'You do not have access to this location.' using errcode='42501';
 end if;
 select * into loc from public.locations l where l.id=p_location_id and l.active;
 if not found then raise exception 'Location is not active.' using errcode='23514'; end if;
 if p_business_date is null or p_business_date>(now() at time zone loc.timezone)::date then
   raise exception 'Choose today or an earlier business date in the location time zone.' using errcode='23514';
 end if;
 if p_period is null or p_period not in ('lunch','midday','dinner') then raise exception 'Choose a valid buffet period.' using errcode='23514'; end if;
 select s.buffet_mode,s.lunch_at,s.midday_at,s.dinner_at into mode,lunch,midday,dinner
 from public.schedule_exceptions s where s.location_id=loc.id and s.business_date=p_business_date and s.active;
 if not found then
   select s.buffet_mode,s.lunch_at,s.midday_at,s.dinner_at into mode,lunch,midday,dinner
   from public.weekly_schedules s where s.location_id=loc.id and s.iso_weekday=extract(isodow from p_business_date);
 end if;
 checkpoint:=case p_period when 'lunch' then lunch when 'midday' then midday when 'dinner' then dinner end;
 if mode is null or mode='closed' or checkpoint is null then raise exception 'This period is not scheduled for the selected date.' using errcode='23514'; end if;
 if p_traffic is null or p_traffic not in ('slower','as_expected','busier','unknown') or p_shortage is null or p_shortage not in ('yes','no','unknown')
   or p_notes is null or length(btrim(p_notes)) not between 1 and 5000 then
   raise exception 'Complete the traffic, shortage and period observations.' using errcode='23514';
 end if;
 if p_entries is null or jsonb_typeof(p_entries)<>'array' or p_zero_waste is null then raise exception 'Invalid waste entries.' using errcode='23514'; end if;
 if jsonb_array_length(p_entries)>200 or p_zero_waste or jsonb_array_length(p_entries)=0 then
   raise exception 'Complete the product checklist, including explicit zeros, and record actual waste (maximum 200 products).' using errcode='23514';
 end if;
 select coalesce(array_agg(p.id order by p.id),'{}'::uuid[]) into expected from public.products p join public.product_categories c on c.id=p.category_id where p.active and c.active;
 if jsonb_array_length(p_entries)<>cardinality(expected) then raise exception 'Complete every configured product. Refresh if the catalog changed.' using errcode='23514'; end if;
 insert into public.waste_logs(location_id,business_date,period,location_name_snapshot,timezone_snapshot,buffet_mode_snapshot,checkpoint_at_snapshot,traffic_observation,shortage_observation,period_notes,zero_waste,submitted_by,period_factors)
 values(loc.id,p_business_date,p_period,loc.name,loc.timezone,mode,checkpoint,p_traffic,p_shortage,btrim(p_notes),p_zero_waste,uid,waste_private.factor_snapshot(p_factor_ids,null))
 returning id into new_id;
 for item in select value from jsonb_array_elements(p_entries) loop
   if jsonb_typeof(item)<>'object' or jsonb_typeof(item->'quantity') is distinct from 'number' then
      raise exception 'Every item requires a numeric quantity.' using errcode='23514';
   end if;
   select p.* into prod from public.products p join public.product_categories c on c.id=p.category_id
   where p.id=(item->>'product_id')::uuid and p.active and c.active;
   if not found then raise exception 'A selected product is unavailable. Refresh the catalog.' using errcode='23514'; end if;
   if prod.unit is distinct from item->>'unit' or prod.count_label is distinct from item->>'count_label' then
     raise exception 'A measurement unit changed. Reload the form before submitting.' using errcode='23514';
   end if;
   select c.name into category from public.product_categories c where c.id=prod.category_id;
   q:=(item->>'quantity')::numeric;
   if q<0 or q>999999 or q<>round(q,3) or (prod.unit='count' and q<>trunc(q)) then
     raise exception 'Enter zero or positive quantities: whole counts or weights with up to three decimals.' using errcode='23514';
   end if;
   if prod.id=any(seen) or not prod.id=any(expected) then raise exception 'Each configured product must be recorded exactly once.' using errcode='23514'; end if;
   seen:=array_append(seen,prod.id);
   checklist:=checklist||jsonb_build_array(jsonb_build_object('product_id',prod.id,'product_name_snapshot',prod.name,'category_name_snapshot',category,'unit_snapshot',prod.unit,'count_label_snapshot',prod.count_label,'quantity',q));
   if q=0 then continue; end if;
   positive_count:=positive_count+1;
   rid:=null;
   reason:=null;
   if rid is not null then
     select * into reason from public.waste_reasons r where r.id=rid and r.active;
     if not found then raise exception 'A selected waste reason is unavailable.' using errcode='23514'; end if;
   end if;
   insert into public.waste_entries(log_id,product_id,category_name_snapshot,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity,reason_id,reason_name_snapshot)
   values(new_id,prod.id,category,prod.name,prod.unit,prod.count_label,q,rid,reason.name);
 end loop;
 if positive_count=0 then raise exception 'At least one product must have recorded waste. Contact your administrator if the period truly had none.' using errcode='23514'; end if;
 if not (seen @> expected and expected @> seen) then raise exception 'Complete every configured product.' using errcode='23514'; end if;
 update public.waste_logs set original_product_checklist=checklist where id=new_id;
 return new_id;
exception when unique_violation then
 raise exception 'A waste log already exists for this location, date and period.' using errcode='23505';
end $function$;
