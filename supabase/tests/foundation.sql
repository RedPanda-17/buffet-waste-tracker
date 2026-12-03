-- Transactional integration checks. Test fixtures never persist.
-- Run with the database owner, not a client API key.
do $test$
declare
  loc_a uuid := gen_random_uuid(); loc_b uuid := gen_random_uuid();
  usr_a uuid := gen_random_uuid(); usr_b uuid := gen_random_uuid();
  usr_admin uuid := gen_random_uuid(); usr_none uuid := gen_random_uuid();
  cat uuid := gen_random_uuid(); prod uuid := gen_random_uuid();
  log_a uuid := gen_random_uuid(); log_b uuid := gen_random_uuid();
  n bigint;
begin
  begin
    insert into auth.users(id,email_confirmed_at,is_anonymous) values (usr_a,now(),false),(usr_b,now(),false),(usr_admin,now(),false),(usr_none,now(),false);
    insert into public.locations(id,name) values (loc_a,'TEST A '||loc_a),(loc_b,'TEST B '||loc_b);
    insert into public.location_memberships(location_id,user_id,role) values(loc_a,usr_a,'recorder'),(loc_b,usr_b,'manager');
    insert into public.study_admins(user_id) values(usr_admin);
    insert into public.product_categories(id,name) values(cat,'TEST '||cat);
    insert into public.products(id,category_id,name,unit,count_label,active) values(prod,cat,'Test chicken','count','pieces',false);
    insert into public.product_costs(product_id,effective_from,unit,count_label,unit_cost,note) values(prod,'2000-01-01','count','pieces',1,'Test fixture');
    update public.products set active=true where id=prod;
    insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,dinner_at) values(loc_a,1,'split','14:00','20:00');
    insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,midday_at,dinner_at) values(loc_a,6,'all_day','14:00','16:30','20:00');
    insert into public.schedule_exceptions(location_id,business_date,buffet_mode,note) values(loc_a,'2099-01-01','closed','Test closure');
    begin
      insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,midday_at,dinner_at) values(loc_a,2,'split','14:00','16:30','20:00');
      raise exception 'Split schedule accepted midday';
    exception when check_violation then null; end;
    begin
      insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,dinner_at) values(loc_a,3,'all_day','14:00','20:00');
      raise exception 'All-day schedule accepted missing midday';
    exception when check_violation then null; end;
    insert into public.waste_logs(id,location_id,business_date,period,location_name_snapshot,timezone_snapshot,buffet_mode_snapshot,checkpoint_at_snapshot,traffic_observation,shortage_observation,period_notes,zero_waste,submitted_by)
    values(log_a,loc_a,'2099-01-02','lunch','TEST A','America/Chicago','split','14:00','slower','no','Test observation',false,usr_a),
          (log_b,loc_b,'2099-01-02','lunch','TEST B','America/Chicago','split','14:00','as_expected','no','Test zero waste',true,usr_b);
    insert into public.waste_entries(log_id,product_id,category_name_snapshot,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity)
    values(log_a,prod,'Test category','Test chicken','count','pieces',3);
    set constraints all immediate;
    begin
      insert into public.waste_entries(log_id,product_id,category_name_snapshot,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity)
      values(log_a,prod,'Test category','Test chicken','count','pieces',1.5);
      raise exception 'Fractional count accepted';
    exception when check_violation then null; end;
    begin
      insert into public.waste_entries(log_id,product_id,category_name_snapshot,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity)
      values(log_a,prod,'Test category','Test chicken','count','pieces',0);
      raise exception 'Zero quantity accepted';
    exception when check_violation then null; end;
    begin
      insert into public.waste_entries(log_id,product_id,category_name_snapshot,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity)
      values(log_b,prod,'Test category','Test chicken','count','pieces',1);
      raise exception 'Zero-waste log accepted an item';
    exception when check_violation then null; end;
    begin
      insert into public.waste_logs(location_id,business_date,period,location_name_snapshot,timezone_snapshot,buffet_mode_snapshot,checkpoint_at_snapshot,traffic_observation,shortage_observation,period_notes,zero_waste,submitted_by)
      values(loc_a,'2099-01-02','lunch','TEST A','America/Chicago','split','14:00','slower','no','Duplicate',true,usr_a);
      raise exception 'Duplicate log accepted';
    exception when unique_violation then null; end;
    begin
      insert into public.waste_logs(location_id,business_date,period,location_name_snapshot,timezone_snapshot,buffet_mode_snapshot,checkpoint_at_snapshot,traffic_observation,shortage_observation,period_notes,zero_waste,submitted_by)
      values(loc_a,'2099-01-03','dinner','TEST A','America/Chicago','split','20:00','slower','no','Empty nonzero',false,usr_a);
      raise exception 'Nonzero log without items accepted';
    exception when check_violation then null; end;
    begin
      insert into public.waste_logs(location_id,business_date,period,location_name_snapshot,timezone_snapshot,buffet_mode_snapshot,checkpoint_at_snapshot,traffic_observation,shortage_observation,period_notes,zero_waste,submitted_by)
      values(loc_a,'2099-01-03','midday','TEST A','America/Chicago','split','16:00','slower','no','Wrong period',true,usr_a);
      raise exception 'Midday accepted for split buffet';
    exception when check_violation then null; end;
    -- Exercise policies under the same role as an authenticated browser.
    perform set_config('request.jwt.claim.sub',usr_a::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',usr_a,'role','authenticated')::text,true);
    execute 'set local role authenticated';
    select count(*) into n from public.locations where id in(loc_a,loc_b);
    if n<>1 or not exists(select 1 from public.locations where id=loc_a) then raise exception 'Location A isolation failed'; end if;
    select count(*) into n from public.waste_logs where id in(log_a,log_b);
    if n<>0 or exists(select 1 from public.waste_entries where log_id=log_a) or exists(select 1 from public.product_costs) then raise exception 'Recorder can read restricted data'; end if;
    if not exists(select 1 from public.recording_period_status(loc_a,'2099-01-02') s where s.period='lunch' and s.id is null) then raise exception 'Recorder status unavailable or leaked ID';end if;
    begin perform public.recording_period_status(loc_b,'2099-01-02');raise exception 'Cross-location status allowed';exception when insufficient_privilege then null;end;
    begin
      update public.waste_logs set period_notes='Unauthorized edit' where id=log_a;
      raise exception 'Browser write accepted';
    exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claim.sub',usr_b::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',usr_b,'role','authenticated')::text,true);
    if exists(select 1 from public.waste_entries where log_id=log_a) then raise exception 'Cross-location entries visible'; end if;
    if not exists(select 1 from public.waste_logs where id=log_b) or not exists(select 1 from public.product_costs where product_id=prod) or not exists(select 1 from public.recording_period_status(loc_b,'2099-01-02') s where s.id=log_b) then raise exception 'Manager data or status hidden'; end if;
    perform set_config('request.jwt.claim.sub',usr_none::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',usr_none,'role','authenticated')::text,true);
    if exists(select 1 from public.locations where id in(loc_a,loc_b)) or exists(select 1 from public.products where id=prod) then raise exception 'Unassigned user has data access'; end if;
    perform set_config('request.jwt.claim.sub',usr_admin::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',usr_admin,'role','authenticated')::text,true);
    select count(*) into n from public.waste_logs where id in(log_a,log_b);
    if n<>2 then raise exception 'Study admin cannot read both locations'; end if;
    execute 'reset role';
    execute 'set local role anon';
    begin
      perform 1 from public.waste_logs;
      raise exception 'Anonymous read accepted';
    exception when insufficient_privilege then null; end;
    begin perform public.recording_period_status(loc_a,'2099-01-02');raise exception 'Anonymous status accepted';exception when insufficient_privilege then null;end;
    execute 'reset role';
    -- Roll back all fixtures even on success, via a dedicated subtransaction exception.
    raise exception using errcode='ZB001',message='Checks passed; rollback fixtures';
  exception when sqlstate 'ZB001' then
    null;
  end;
end $test$;
select 'PASS: schedule rules, measurement validation, duplicate prevention, zero-waste integrity, member isolation, admin read, unassigned denial, anonymous denial, browser write denial; fixtures rolled back' as result;
