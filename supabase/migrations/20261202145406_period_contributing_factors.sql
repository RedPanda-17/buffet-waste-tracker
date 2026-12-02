-- NULL means legacy/not collected, [] means no factors selected.
alter table public.waste_logs add column period_factors jsonb check(period_factors is null or jsonb_typeof(period_factors)='array');
insert into public.waste_reasons(name,sort_order,active) select x.name,x.sort_order,true from (values ('Slower than expected traffic',0),('Unexpected increase in traffic',1)) x(name,sort_order) where not exists(select 1 from public.waste_reasons r where lower(r.name)=lower(x.name));
create function waste_private.factor_snapshot(ids uuid[], existing jsonb) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare id_value uuid; label_value text; output jsonb:='[]'::jsonb;
begin
 if ids is null or cardinality(ids)>100 or array_position(ids,null) is not null or cardinality(ids)<>(select count(distinct i) from unnest(ids) i) then raise exception 'Invalid contributing factors.' using errcode='23514';end if;
 foreach id_value in array ids loop
  select x->>'name' into label_value from jsonb_array_elements(coalesce(existing,'[]'::jsonb)) x where x->>'id'=id_value::text;
  if not found then select r.name into label_value from public.waste_reasons r where r.id=id_value and r.active;end if;
  if label_value is null then raise exception 'A selected contributing factor is unavailable.' using errcode='23514';end if;
  output:=output||jsonb_build_array(jsonb_build_object('id',id_value,'name',label_value));
 end loop;
 if jsonb_array_length(output)>1 and exists(select 1 from jsonb_array_elements(output) x where lower(x->>'name')='unknown') then raise exception 'Select Unknown by itself, or select observed factors.' using errcode='23514';end if;
 return (select coalesce(jsonb_agg(x order by x->>'id'),'[]'::jsonb) from jsonb_array_elements(output) x);
end $$;
revoke all on function waste_private.factor_snapshot(uuid[],jsonb) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION waste_private.submit_waste_log_v2(p_location_id uuid, p_business_date date, p_period text, p_traffic text, p_shortage text, p_notes text, p_zero_waste boolean, p_entries jsonb, p_factor_ids uuid[])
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
 q numeric; rid uuid;
begin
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
 if jsonb_array_length(p_entries)>200 or p_zero_waste<>(jsonb_array_length(p_entries)=0) then
   raise exception 'Record at least one item or explicitly select zero waste (maximum 200 items).' using errcode='23514';
 end if;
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
   if q<=0 or q>999999 or q<>round(q,3) or (prod.unit='count' and q<>trunc(q)) then
     raise exception 'Enter positive quantities: whole counts or weights with up to three decimals.' using errcode='23514';
   end if;
   rid:=null;
   reason:=null;
   if rid is not null then
     select * into reason from public.waste_reasons r where r.id=rid and r.active;
     if not found then raise exception 'A selected waste reason is unavailable.' using errcode='23514'; end if;
   end if;
   insert into public.waste_entries(log_id,product_id,category_name_snapshot,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity,reason_id,reason_name_snapshot)
   values(new_id,prod.id,category,prod.name,prod.unit,prod.count_label,q,rid,reason.name);
 end loop;
 return new_id;
exception when unique_violation then
 raise exception 'A waste log already exists for this location, date and period.' using errcode='23505';
end $function$
;
CREATE OR REPLACE FUNCTION waste_private.correct_waste_log_v2(p_log_id uuid, p_expected_revision integer, p_traffic text, p_shortage text, p_notes text, p_zero_waste boolean, p_entries jsonb, p_reason text, p_factor_ids uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_uid uuid:=auth.uid(); v_log public.waste_logs%rowtype; v_entry public.waste_entries%rowtype;
 v_prod public.products%rowtype; v_category text; v_reason_name text; v_rid uuid; v_q numeric;
 v_item jsonb; v_id uuid; v_keep uuid[]:='{}'; v_before jsonb; v_after jsonb; v_audit uuid;
begin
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
 if jsonb_array_length(p_entries)>200 or p_zero_waste<>(jsonb_array_length(p_entries)=0) then raise exception 'Supply items or explicitly mark zero waste (maximum 200 items).' using errcode='23514'; end if;
 select jsonb_build_object('log',to_jsonb(l),'entries',coalesce((select jsonb_agg(to_jsonb(e) order by e.id) from public.waste_entries e where e.log_id=p_log_id),'[]'::jsonb)) into v_before from public.waste_logs l where l.id=p_log_id;
 update public.waste_logs set traffic_observation=p_traffic,shortage_observation=p_shortage,period_notes=btrim(p_notes),zero_waste=p_zero_waste,period_factors=case when p_factor_ids is null then v_log.period_factors else waste_private.factor_snapshot(p_factor_ids,v_log.period_factors) end where id=p_log_id;
 for v_item in select value from jsonb_array_elements(p_entries) loop
   if jsonb_typeof(v_item)<>'object' or jsonb_typeof(v_item->'quantity') is distinct from 'number' then raise exception 'Every item requires a numeric quantity.' using errcode='23514'; end if;
   v_q:=(v_item->>'quantity')::numeric;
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
 delete from public.waste_entries e where e.log_id=p_log_id and not(e.id=any(v_keep));
 select jsonb_build_object('log',to_jsonb(l),'entries',coalesce((select jsonb_agg(to_jsonb(e) order by e.id) from public.waste_entries e where e.log_id=p_log_id),'[]'::jsonb)) into v_after from public.waste_logs l where l.id=p_log_id;
 if v_before=v_after then raise exception 'No changes to save.' using errcode='23514'; end if;
 insert into public.correction_history(log_id,changed_by,correction_reason,before_values,after_values)
 values(p_log_id,v_uid,btrim(p_reason),v_before,v_after) returning id into v_audit;
 return v_audit;
end $function$
;
create function public.submit_waste_log_v2(p_location_id uuid,p_business_date date,p_period text,p_traffic text,p_shortage text,p_notes text,p_zero_waste boolean,p_entries jsonb,p_factor_ids uuid[]) returns uuid language sql security invoker set search_path='' as $$ select waste_private.submit_waste_log_v2(p_location_id,p_business_date,p_period,p_traffic,p_shortage,p_notes,p_zero_waste,p_entries,p_factor_ids) $$;
create function public.correct_waste_log_v2(p_log_id uuid,p_expected_revision integer,p_traffic text,p_shortage text,p_notes text,p_zero_waste boolean,p_entries jsonb,p_reason text,p_factor_ids uuid[]) returns uuid language sql security invoker set search_path='' as $$ select waste_private.correct_waste_log_v2(p_log_id,p_expected_revision,p_traffic,p_shortage,p_notes,p_zero_waste,p_entries,p_reason,p_factor_ids) $$;
revoke all on function public.submit_waste_log_v2(uuid,date,text,text,text,text,boolean,jsonb,uuid[]),waste_private.submit_waste_log_v2(uuid,date,text,text,text,text,boolean,jsonb,uuid[]),public.correct_waste_log_v2(uuid,integer,text,text,text,boolean,jsonb,text,uuid[]),waste_private.correct_waste_log_v2(uuid,integer,text,text,text,boolean,jsonb,text,uuid[]) from public,anon,authenticated;
grant execute on function public.submit_waste_log_v2(uuid,date,text,text,text,text,boolean,jsonb,uuid[]),waste_private.submit_waste_log_v2(uuid,date,text,text,text,text,boolean,jsonb,uuid[]),public.correct_waste_log_v2(uuid,integer,text,text,text,boolean,jsonb,text,uuid[]),waste_private.correct_waste_log_v2(uuid,integer,text,text,text,boolean,jsonb,text,uuid[]) to authenticated;
