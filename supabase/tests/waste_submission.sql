-- Rollback-only integration tests.
do $test$
declare
 a uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); u uuid:=gen_random_uuid();
 loc uuid; otherloc uuid; cat uuid; chicken uuid; potatoes uuid; rid uuid; v_log uuid;
 d date:=current_date-(extract(isodow from current_date)::int%7+1); item jsonb; items jsonb;
begin
begin
 -- Choose a previous Saturday, independent of the test date.
 d:=current_date-((extract(isodow from current_date)::int+1)%7+1);
 d:=d-((extract(isodow from d)::int+1)%7);
 insert into auth.users(id,email_confirmed_at,is_anonymous) values(a,now(),false),(r,now(),false),(u,now(),false);
 insert into public.study_admins(user_id) values(a);
 insert into public.locations(name) values('TEST '||a) returning id into loc;
 insert into public.locations(name) values('OTHER '||a) returning id into otherloc;
 insert into public.location_memberships(location_id,user_id,role) values(loc,r,'recorder');
 insert into public.product_categories(name) values('TEST '||a) returning id into cat;
 insert into public.products(category_id,name,unit,count_label,active) values(cat,'Chicken','count','pieces',false) returning id into chicken;
 insert into public.product_costs(product_id,effective_from,unit,count_label,unit_cost,note) values(chicken,'2000-01-01','count','pieces',1,'Test fixture');
 update public.products set active=true where id=chicken;
 insert into public.products(category_id,name,unit,active) values(cat,'Potatoes','lb',false) returning id into potatoes;
 insert into public.product_costs(product_id,effective_from,unit,count_label,unit_cost,note) values(potatoes,'2000-01-01','lb',null,1,'Test fixture');
 update public.products set active=true where id=potatoes;
 insert into public.waste_reasons(name) values('TEST '||a) returning id into rid;
 insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,midday_at,dinner_at)
 values(loc,6,'all_day','14:00','16:00','20:00'),(otherloc,6,'all_day','14:00','16:00','20:00');
 insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,dinner_at) values(loc,7,'split','14:00','20:00');
 insert into public.schedule_exceptions(location_id,business_date,buffet_mode,note,active)
 values(loc,d-7,'closed','Test closure',true),(loc,d-14,'closed','Inactive closure',false);
 item:=jsonb_build_object('product_id',chicken,'quantity',3,'unit','count','count_label','pieces','reason_id',rid);
 select jsonb_agg(jsonb_build_object('product_id',p.id,'quantity',case when p.id=chicken then 3 when p.id=potatoes then 1.25 else 0 end,'unit',p.unit,'count_label',p.count_label) order by p.id) into items from public.products p join public.product_categories c on c.id=p.category_id where p.active and c.active;
 perform set_config('request.jwt.claim.sub',r::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',r,'role','authenticated')::text,true);
 execute 'set local role authenticated';
 v_log:=public.submit_waste_log_v3(loc,d,'lunch','slower','no','Test traffic',false,items,'{}'::uuid[]);
 set constraints all immediate;
 if not exists(select 1 from public.recording_period_status(loc,d) s where s.period='lunch' and s.id is null) or exists(select 1 from public.waste_logs where id=v_log) then raise exception 'Recorder status or data isolation failed';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
 if (select count(*) from public.waste_entries e where e.log_id=v_log)<>2 then raise exception 'Items missing'; end if;
 if not exists(select 1 from public.waste_logs l where l.id=v_log and l.submitted_by=r and l.checkpoint_at_snapshot='14:00' and l.period_notes='Test traffic') then raise exception 'Header invalid'; end if;
 if not exists(select 1 from public.waste_entries e where e.log_id=v_log and e.product_id=chicken and e.unit_snapshot='count' and e.quantity=3 and e.reason_id is null) then raise exception 'Snapshot invalid'; end if;
 set constraints all deferred;
 perform set_config('request.jwt.claim.sub',r::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',r,'role','authenticated')::text,true);
 begin perform public.submit_waste_log_v3(loc,d,'lunch','slower','no','Duplicate',false,items,'{}'::uuid[]); raise exception 'Duplicate allowed'; exception when unique_violation then null; end;
 begin perform public.submit_waste_log_v3(loc,d,'midday','slower','no','Bad',false,(select jsonb_agg(case when v->>'product_id'=chicken::text then v||'{"quantity":1.5}'::jsonb else v end) from jsonb_array_elements(items) v),'{}'::uuid[]); raise exception 'Fractional count accepted'; exception when check_violation then null; end;
 if exists(select 1 from public.recording_period_status(loc,d) where period='midday') then raise exception 'Partial log persisted'; end if;
 begin perform public.submit_waste_log_v3(loc,d,'midday','slower','no','Wrong unit',false,(select jsonb_agg(case when v->>'product_id'=chicken::text then v||'{"unit":"lb"}'::jsonb else v end) from jsonb_array_elements(items) v),'{}'::uuid[]); raise exception 'Unit mismatch accepted'; exception when check_violation then null; end;
 begin perform public.submit_waste_log_v3(loc,d,'midday','slower','no','Empty',false,'[]','{}'::uuid[]); raise exception 'Empty nonzero accepted'; exception when check_violation then null; end;
 begin perform public.submit_waste_log_v3(loc,d,'midday','slower','no','Contradictory',true,items,'{}'::uuid[]); raise exception 'Zero with entries accepted'; exception when check_violation then null; end;
 begin perform public.submit_waste_log_v3(loc,d,'midday','slower','no',' ',true,'[]','{}'::uuid[]); raise exception 'Blank notes accepted'; exception when check_violation then null; end;
 begin perform public.submit_waste_log_v3(loc,d-7,'lunch','slower','no','Closed',false,items,'{}'::uuid[]); raise exception 'Closure ignored'; exception when check_violation then null; end;
 begin perform public.submit_waste_log_v3(loc,d+1,'midday','slower','no','Wrong period',false,items,'{}'::uuid[]); raise exception 'Split midday accepted'; exception when check_violation then null; end;
 begin perform public.submit_waste_log_v3(loc,d+2,'lunch','slower','no','Missing schedule',false,items,'{}'::uuid[]); raise exception 'Unscheduled period accepted'; exception when check_violation then null; end;
 begin perform public.submit_waste_log_v3(loc,current_date+7,'lunch','slower','no','Future',false,items,'{}'::uuid[]); raise exception 'Future date accepted'; exception when check_violation then null; end;
 begin perform public.submit_waste_log_v3(otherloc,d,'lunch','slower','no','Wrong location',false,items,'{}'::uuid[]); raise exception 'Cross-location write accepted'; exception when insufficient_privilege then null; end;
 perform public.submit_waste_log_v3(loc,d,'midday','as_expected','no','Midday test',false,items,'{}'::uuid[]);
 perform public.submit_waste_log_v3(loc,d-14,'lunch','as_expected','no','Inactive override ignored',false,items,'{}'::uuid[]);
 set constraints all immediate;
 begin update public.waste_logs set period_notes='Changed' where id=v_log; raise exception 'Direct write accepted'; exception when insufficient_privilege then null; end;
 set constraints all deferred;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 begin perform public.submit_waste_log_v3(loc,d,'dinner','slower','no','Unassigned',false,items,'{}'::uuid[]); raise exception 'Unassigned accepted'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
 perform public.submit_waste_log_v3(otherloc,d,'lunch','unknown','unknown','Admin test',false,items,'{}'::uuid[]);
 set constraints all immediate;
 execute 'reset role';
 execute 'set local role anon';
 begin perform public.submit_waste_log_v3(loc,d,'dinner','slower','no','Anon',false,items,'{}'::uuid[]); raise exception 'Anonymous accepted'; exception when insufficient_privilege then null; end;
 execute 'reset role';
 raise exception using errcode='ZB003',message='Rollback fixtures';
exception when sqlstate 'ZB003' then null;
end;
end $test$;
select 'PASS: atomic header and items, snapshots, duplicates, invalid quantities, zero-waste rejection, notes, schedule rules, dates, recorder isolation, admin access, direct writes denied, anonymous denied; fixtures rolled back' as result;