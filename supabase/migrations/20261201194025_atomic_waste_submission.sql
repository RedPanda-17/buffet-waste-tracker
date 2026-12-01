-- Atomic buffet submission. Privileged implementation is in a non-exposed schema.
-- Public RPC is SECURITY INVOKER; only the explicitly checked implementation can write.
create function waste_private.submit_waste_log(
 p_location_id uuid,p_business_date date,p_period text,p_traffic text,p_shortage text,
 p_notes text,p_zero_waste boolean,p_entries jsonb
) returns uuid
language plpgsql security definer set search_path='' as $$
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
 insert into public.waste_logs(location_id,business_date,period,location_name_snapshot,timezone_snapshot,buffet_mode_snapshot,checkpoint_at_snapshot,traffic_observation,shortage_observation,period_notes,zero_waste,submitted_by)
 values(loc.id,p_business_date,p_period,loc.name,loc.timezone,mode,checkpoint,p_traffic,p_shortage,btrim(p_notes),p_zero_waste,uid)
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
   rid:=nullif(item->>'reason_id','')::uuid;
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
end $$;
revoke all on function waste_private.submit_waste_log(uuid,date,text,text,text,text,boolean,jsonb) from public,anon,authenticated;
grant usage on schema waste_private to authenticated;
grant execute on function waste_private.submit_waste_log(uuid,date,text,text,text,text,boolean,jsonb) to authenticated;
create function public.submit_waste_log(
 p_location_id uuid,p_business_date date,p_period text,p_traffic text,p_shortage text,
 p_notes text,p_zero_waste boolean,p_entries jsonb
) returns uuid
language sql security invoker set search_path='' as $$
 select waste_private.submit_waste_log(p_location_id,p_business_date,p_period,p_traffic,p_shortage,p_notes,p_zero_waste,p_entries)
$$;
revoke all on function public.submit_waste_log(uuid,date,text,text,text,text,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.submit_waste_log(uuid,date,text,text,text,text,boolean,jsonb) to authenticated;
-- Direct INSERT/UPDATE/DELETE on waste logs/entries remain prohibited.
