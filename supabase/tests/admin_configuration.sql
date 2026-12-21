-- Admin configuration integration checks; fixtures roll back.
do $test$
declare a uuid:=gen_random_uuid(); m uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); loc uuid; cat uuid; prod uuid; reason uuid; n bigint;
begin
begin
 insert into auth.users(id,email_confirmed_at,is_anonymous) values(a,now(),false),(m,now(),false),(r,now(),false),(u,now(),false);
 insert into public.study_admins(user_id) values(a);
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
 execute 'set local role authenticated';
 insert into public.locations(name,timezone,active) values('TEST '||a,'America/Chicago',true) returning id into loc;
 insert into public.product_categories(name,active,sort_order) values('TEST '||a,true,0) returning id into cat;
 insert into public.products(category_id,name,unit,count_label,active,sort_order) values(cat,'Test chicken','count','pieces',false,0) returning id into prod;
 insert into public.product_costs(product_id,effective_from,unit,count_label,unit_cost,note) values(prod,'2000-01-01','count','pieces',1,'Test fixture');
 update public.products set active=true where id=prod;
 insert into public.waste_reasons(name,active,sort_order) values('TEST '||a,true,0) returning id into reason;
 insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,midday_at,dinner_at) values(loc,6,'all_day','14:00','16:00','20:00');
 insert into public.schedule_exceptions(location_id,business_date,buffet_mode,note,active) values(loc,'2099-01-01','closed','Test',true);
 begin insert into public.location_memberships(location_id,user_id,role,active) values(loc,m,'manager',true); raise exception 'Direct membership creation allowed'; exception when insufficient_privilege then null; end;
 execute 'reset role';
 insert into public.location_memberships(location_id,user_id,role,active) values(loc,m,'manager',true),(loc,r,'recorder',true);
 execute 'set local role authenticated';
 update public.locations set name='RENAMED '||a where id=loc;
 update public.product_categories set sort_order=1 where id=cat;
 update public.products set active=false where id=prod;
 update public.waste_reasons set active=false where id=reason;
 update public.weekly_schedules set buffet_mode='split',midday_at=null where location_id=loc and iso_weekday=6;
 update public.schedule_exceptions set active=false where location_id=loc and business_date='2099-01-01';
 begin update public.location_memberships set role='recorder' where location_id=loc and user_id=m; raise exception 'Direct membership edit allowed'; exception when insufficient_privilege then null; end;
 if not exists(select 1 from public.locations where id=loc and name='RENAMED '||a)
 or not exists(select 1 from public.product_categories where id=cat and sort_order=1)
 or not exists(select 1 from public.products where id=prod and not active)
 or not exists(select 1 from public.waste_reasons where id=reason and not active)
 or not exists(select 1 from public.weekly_schedules where location_id=loc and buffet_mode='split')
 or not exists(select 1 from public.schedule_exceptions where location_id=loc and not active)
 or not exists(select 1 from public.location_memberships where location_id=loc and user_id=m and role='manager') then raise exception 'Admin update failed'; end if;

 begin update public.locations set timezone='Invalid/Zone' where id=loc; raise exception 'Invalid timezone accepted'; exception when check_violation then null; end;
 begin delete from public.products where id=prod; raise exception 'Delete allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.study_admins(user_id) values(u); raise exception 'Admin escalation allowed'; exception when insufficient_privilege then null; end;
 begin update public.products set id=gen_random_uuid() where id=prod; raise exception 'ID mutation allowed'; exception when insufficient_privilege then null; end;
 for n in 1..3 loop
  perform set_config('request.jwt.claim.sub',(case n when 1 then m when 2 then r else u end)::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',case n when 1 then m when 2 then r else u end,'role','authenticated')::text,true);
  begin insert into public.locations(name,timezone,active) values('DENIED '||gen_random_uuid(),'America/Chicago',true); raise exception 'Non-admin insert allowed'; exception when insufficient_privilege then null; end;
  begin update public.products set active=true where id=prod; if found then raise exception 'Non-admin product edit allowed'; end if; exception when insufficient_privilege then null; end;
  begin update public.location_memberships set role='manager' where location_id=loc and user_id=r; if found then raise exception 'Non-admin membership edit allowed'; end if; exception when insufficient_privilege then null; end;
  begin insert into public.study_admins(user_id) values(u); raise exception 'Non-admin escalation allowed'; exception when insufficient_privilege then null; end;
 end loop;
 execute 'reset role';
 execute 'set local role anon';
 begin insert into public.locations(name,timezone,active) values('DENIED','America/Chicago',true); raise exception 'Anonymous insert allowed'; exception when insufficient_privilege then null; end;
 execute 'reset role';
 raise exception using errcode='ZB002',message='Checks passed; rollback fixtures';
exception when sqlstate 'ZB002' then null;
end;
end $test$;
select 'PASS: seven configuration tables, admin inserts/updates, manager/recorder/unassigned/anonymous denial, invalid timezone, no deletes or escalation; fixtures rolled back' as result;