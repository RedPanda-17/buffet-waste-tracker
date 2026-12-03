do $test$
declare a uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); l uuid; p uuid; c uuid; f uuid; g uuid; log_id uuid; audit_id uuid; d date:='2026-11-30'; old_count integer; items jsonb; selected_product uuid; correct_items jsonb;
begin
begin
 insert into auth.users(id,email_confirmed_at) values(a,now()),(r,now());
 insert into public.study_admins(user_id) values(a);
 insert into public.locations(name,timezone) values('TEST FACTOR '||a,'America/Chicago') returning id into l;
 insert into public.location_memberships(location_id,user_id,role) values(l,r,'recorder');
 insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,dinner_at) values(l,1,'split','13:30','20:00');
 select id into f from public.waste_reasons where name='Overproduction' and active limit 1;
 select id into g from public.waste_reasons where name='Holding time exceeded' and active limit 1;
 if f is null or g is null then raise exception 'missing test factors'; end if;
 select p.id into selected_product from public.products p join public.product_categories c on c.id=p.category_id where p.active and c.active order by p.id limit 1;
 select jsonb_agg(jsonb_build_object('product_id',p.id,'quantity',case when p.id=selected_product then 1 else 0 end,'unit',p.unit,'count_label',p.count_label)) into items from public.products p join public.product_categories c on c.id=p.category_id where p.active and c.active;
 perform set_config('request.jwt.claim.sub',r::text,true); execute 'set local role authenticated';
 log_id:=public.submit_waste_log_v3(l,d,'lunch','as_expected','no','TEST',false,items,array[f,g]);

 begin perform public.correct_waste_log_v2(log_id,0,'as_expected','no','TEST',false,items,'TEST',array[f]);raise exception 'Recorder correction allowed';exception when insufficient_privilege then null;end;
 begin perform public.submit_waste_log_v3(l,d,'dinner','as_expected','no','TEST',false,items,array[f,f]);raise exception 'Duplicate factors accepted';exception when check_violation then null;end;
 begin perform public.submit_waste_log_v3(l,d,'dinner','as_expected','no','TEST',false,items,array[gen_random_uuid()]);raise exception 'Invalid factor accepted';exception when check_violation then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if (select jsonb_array_length(period_factors) from public.waste_logs where id=log_id)<>2 then raise exception 'missing factor snapshot';end if;
 audit_id:=public.correct_waste_log_v2(log_id,0,'as_expected','no','TEST',false,items,'Factor correction',array[f]);
 if (select jsonb_array_length(before_values->'log'->'period_factors') from public.correction_history where id=audit_id)<>2 or (select jsonb_array_length(after_values->'log'->'period_factors') from public.correction_history where id=audit_id)<>1 then raise exception 'Audit snapshot mismatch';end if;
 begin perform public.correct_waste_log_v2(log_id,0,'as_expected','no','TEST',false,items,'Stale',array[g]);raise exception 'Stale correction allowed';exception when serialization_failure then null;end;
 execute 'reset role';raise exception using errcode='ZB005',message='Rollback';
exception when sqlstate 'ZB005' then null;
end;
end $test$;
select 'PASS: multiple factors, duplicate/invalid rejection, recorder access, correction audit and revision; fixtures rolled back' result,(select count(*) from public.waste_logs where period_factors is null) legacy_logs;