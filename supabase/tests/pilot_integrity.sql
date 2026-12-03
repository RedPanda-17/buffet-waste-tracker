-- Synthetic pilot regression; all fixtures roll back.
do $test$
declare a uuid:=gen_random_uuid(); m uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); l uuid; first_log uuid; first_loc uuid; first_product uuid; second_product uuid; items jsonb; revised jsonb; orig jsonb; n integer; d date:=(now() at time zone 'America/Chicago')::date-1; k integer;
begin
 begin
 insert into auth.users(id,email_confirmed_at,is_anonymous) values(a,now(),false),(m,now(),false),(r,now(),false);
 insert into public.study_admins(user_id) values(a);
 select id into first_product from public.products p where active and exists(select 1 from public.product_categories c where c.id=p.category_id and c.active) order by id limit 1;
 select id into second_product from public.products p where active and id<>first_product and exists(select 1 from public.product_categories c where c.id=p.category_id and c.active) order by id limit 1;
 select jsonb_agg(jsonb_build_object('product_id',p.id,'quantity',case when p.id=first_product then 1 else 0 end,'unit',p.unit,'count_label',p.count_label) order by p.id) into items from public.products p join public.product_categories c on c.id=p.category_id where p.active and c.active;
 if first_product is null or second_product is null then raise exception 'Pilot requires two active products';end if;
 for k in 1..10 loop
  insert into public.locations(name,timezone) values('TEST PILOT '||a||' '||k,'America/Chicago') returning id into l;
  if k=1 then first_loc:=l;insert into public.location_memberships(location_id,user_id,role) values(l,m,'manager'),(l,r,'recorder');end if;
  insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,dinner_at) values(l,extract(isodow from d),'split','13:30','20:00');
  perform set_config('request.jwt.claim.sub',a::text,true);execute 'set local role authenticated';
  if k=1 then first_log:=public.submit_waste_log_v3(l,d,'lunch','as_expected','no','Test',false,items,'{}');else perform public.submit_waste_log_v3(l,d,'lunch','as_expected','no','Test',false,items,'{}');end if;
  execute 'reset role';
 end loop;
 select original_product_checklist into orig from public.waste_logs where id=first_log;
 perform set_config('request.jwt.claim.sub',m::text,true);execute 'set local role authenticated';
 select jsonb_agg(case when j->>'product_id'=first_product::text then j||'{"quantity":0}'::jsonb when j->>'product_id'=second_product::text then j||'{"quantity":2}'::jsonb else j end) into revised from jsonb_array_elements(items) j;
 begin perform public.correct_waste_log_v2(first_log,0,'as_expected','no','Test',false,revised-0,'Incomplete',null);raise exception 'Incomplete accepted';exception when check_violation then null;end;
 begin perform public.correct_waste_log_v2(first_log,0,'as_expected','no','Test',false,(revised-0)||jsonb_build_array(revised->1),'Duplicate',null);raise exception 'Duplicate accepted';exception when check_violation then null;end;
 perform public.correct_waste_log_v2(first_log,0,'as_expected','no','Test',false,revised,'Change assessed quantities',null);
 if (select original_product_checklist from public.waste_logs where id=first_log) is distinct from orig then raise exception 'Original checklist changed';end if;
 if (select count(*) from public.waste_entries where log_id=first_log)<>1 or not exists(select 1 from public.waste_entries where log_id=first_log and product_id=second_product and quantity=2) then raise exception 'Current quantities wrong';end if;
 if (select count(*) from public.correction_history where log_id=first_log)<>1 then raise exception 'Audit missing';end if;
 begin perform public.correct_waste_log_v2(first_log,0,'as_expected','no','Test',false,revised,'Stale',null);raise exception 'Stale accepted';exception when serialization_failure then null;end;
 begin perform public.submit_waste_log(first_loc,d,'dinner','as_expected','no','Legacy',true,'[]');raise exception 'Legacy submission accessible';exception when insufficient_privilege then null;end;
 begin perform public.submit_waste_log_v2(first_loc,d,'dinner','as_expected','no','Legacy',true,'[]','{}');raise exception 'Legacy v2 accessible';exception when insufficient_privilege then null;end;
 begin perform public.correct_waste_log(first_log,1,'as_expected','no','Legacy',true,'[]','Legacy');raise exception 'Legacy correction accessible';exception when insufficient_privilege then null;end;
 if (select count(*) from public.waste_logs where business_date=d and location_id<>first_loc and location_name_snapshot like 'TEST PILOT %')<>0 then raise exception 'Cross-location access';end if;
 perform set_config('request.jwt.claim.sub',r::text,true);
 if exists(select 1 from public.waste_logs where id=first_log) or exists(select 1 from public.waste_entries where log_id=first_log) or exists(select 1 from public.correction_history where log_id=first_log) or exists(select 1 from public.product_costs) then raise exception 'Recorder can read restricted data';end if;
 if not exists(select 1 from public.recording_period_status(first_loc,d) s where s.period='lunch' and s.id is null) then raise exception 'Recorder status missing';end if;
 begin perform public.correct_waste_log_v2(first_log,1,'as_expected','no','Test',false,revised,'Unauthorized',null);raise exception 'Recorder correction allowed';exception when insufficient_privilege then null;end;
 set constraints all immediate;execute 'reset role';raise exception using errcode='ZB005',message='Rollback';
 exception when sqlstate 'ZB005' then null;end;
end $test$;
select 'PASS: ten locations, isolated access, full checklist corrections, zero-to-positive and positive-to-zero, audit and original preservation, retired endpoints, stale revision and recorder denial; fixtures rolled back' result;