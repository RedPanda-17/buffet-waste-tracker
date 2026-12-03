-- POC integrity: retain historical endpoints as owner-only definitions; require historical checklist for new-style corrections.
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
end $function$
;
revoke execute on function public.submit_waste_log(uuid,date,text,text,text,text,boolean,jsonb),waste_private.submit_waste_log(uuid,date,text,text,text,text,boolean,jsonb),public.submit_waste_log_v2(uuid,date,text,text,text,text,boolean,jsonb,uuid[]),waste_private.submit_waste_log_v2(uuid,date,text,text,text,text,boolean,jsonb,uuid[]),public.correct_waste_log(uuid,integer,text,text,text,boolean,jsonb,text),waste_private.correct_waste_log(uuid,integer,text,text,text,boolean,jsonb,text) from public,anon,authenticated;
create index if not exists waste_logs_business_date_idx on public.waste_logs(business_date desc,submitted_at desc,id);
