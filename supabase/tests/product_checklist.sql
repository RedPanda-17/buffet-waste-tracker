do $test$
declare a uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); l uuid; logid uuid; d date:=(now() at time zone 'America/Chicago')::date-1; items jsonb; zeros jsonb; n integer; first_id uuid; existing_count bigint;
begin
 begin
  insert into auth.users(id,email_confirmed_at,is_anonymous) values(a,now(),false),(r,now(),false);
  insert into public.study_admins(user_id) values(a);
  insert into public.locations(name,timezone) values('TEST CHECKLIST '||a,'America/Chicago') returning id into l;
  insert into public.location_memberships(location_id,user_id,role) values(l,r,'recorder');
  insert into public.weekly_schedules(location_id,iso_weekday,buffet_mode,lunch_at,dinner_at) values(l,extract(isodow from d),'split','13:30','20:00');
  select min(p.id::text)::uuid into first_id from public.products p join public.product_categories c on c.id=p.category_id where p.active and c.active;
  select jsonb_agg(jsonb_build_object('product_id',p.id,'quantity',case when p.id=first_id then 1 else 0 end,'unit',p.unit,'count_label',p.count_label) order by p.id),jsonb_agg(jsonb_build_object('product_id',p.id,'quantity',0,'unit',p.unit,'count_label',p.count_label) order by p.id),count(*) into items,zeros,n from public.products p join public.product_categories c on c.id=p.category_id where p.active and c.active;
  if n<2 then raise exception 'Test requires at least 2 configured products';end if;
  perform set_config('request.jwt.claim.sub',r::text,true);execute 'set local role authenticated';
  begin perform public.submit_waste_log_v3(l,d,'lunch','as_expected','no','Test',false,items-0,'{}');raise exception 'Incomplete checklist allowed';exception when check_violation then null;end;
  begin perform public.submit_waste_log_v3(l,d,'lunch','as_expected','no','Test',false,(items-0)||jsonb_build_array(items->1),'{}');raise exception 'Duplicate item allowed';exception when check_violation then null;end;
  begin perform public.submit_waste_log_v3(l,d,'lunch','as_expected','no','Test',false,zeros,'{}');raise exception 'All zero allowed';exception when check_violation then null;end;
  begin perform public.submit_waste_log_v3(l,d,'lunch','as_expected','no','Test',false,jsonb_set(items,'{0,quantity}','-1'),'{}');raise exception 'Negative allowed';exception when check_violation then null;end;
  logid:=public.submit_waste_log_v3(l,d,'lunch','as_expected','no','Test',false,items,'{}');
  if not exists(select 1 from public.recording_period_status(l,d) s where s.period='lunch' and s.id is null) then raise exception 'Recorder status missing';end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  if (select jsonb_array_length(original_product_checklist) from public.waste_logs where id=logid)<>n or (select count(*) from public.waste_entries where log_id=logid)<>1 then raise exception 'Checklist storage mismatch';end if;
  if (select count(*) from public.waste_logs w cross join lateral jsonb_array_elements(w.original_product_checklist) j where w.id=logid and (j->>'quantity')::numeric=0)<>n-1 then raise exception 'Zeros missing';end if;
  set constraints all immediate;
  execute 'reset role';raise exception using errcode='ZB005',message='Rollback';
 exception when sqlstate 'ZB005' then null;
 end;
end $test$;
select 'PASS: full checklist required, duplicate, negative and all-zero rejected, original zeros stored, positive-only waste entries; fixtures rolled back' result;