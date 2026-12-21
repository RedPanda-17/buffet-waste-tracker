do $test$
declare a uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); m uuid:=gen_random_uuid(); l uuid; p uuid; c uuid; v numeric;
begin
begin
 insert into auth.users(id,email_confirmed_at,is_anonymous) values(a,now(),false),(r,now(),false),(m,now(),false);
 insert into public.study_admins(user_id) values(a);
 insert into public.locations(name) values('TEST COST '||a) returning id into l;
 insert into public.location_memberships(location_id,user_id,role) values(l,r,'recorder'),(l,m,'manager');
 insert into public.product_categories(name) values('TEST COST '||a) returning id into c;
 insert into public.products(name,category_id,unit,count_label,active) values('TEST',c,'count','pieces',false) returning id into p;
 perform set_config('request.jwt.claim.sub',a::text,true); execute 'set local role authenticated';
 insert into public.product_costs(product_id,effective_from,unit,count_label,unit_cost,note) values(p,'2026-09-01','count','pieces',.49,'Test'),(p,'2026-10-01','count','pieces',.55,'Test');
 update public.products set active=true where id=p;
 select unit_cost into v from public.product_costs where product_id=p and effective_from<='2026-09-30' order by effective_from desc limit 1;
 if v<>.49 then raise exception 'Incorrect historical rate'; end if;
 begin update public.product_costs set unit_cost=1 where product_id=p; raise exception 'Update allowed'; exception when insufficient_privilege then null; end;
 begin delete from public.product_costs where product_id=p; raise exception 'Delete allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.product_costs(product_id,effective_from,unit,count_label,unit_cost,note) values(p,'2026-11-01','oz',null,.5,'Wrong unit'); raise exception 'Wrong unit accepted'; exception when check_violation then null; end;
 begin insert into public.product_costs(product_id,effective_from,unit,count_label,unit_cost,note) values(p,'2026-11-01','count','pieces',-.5,'Negative'); raise exception 'Negative accepted'; exception when check_violation then null; end;
 perform set_config('request.jwt.claim.sub',r::text,true);
 if exists(select 1 from public.product_costs where product_id=p) then raise exception 'Recorder cost read allowed';end if;
 begin insert into public.product_costs(product_id,effective_from,unit,count_label,unit_cost,note) values(p,'2026-11-01','count','pieces',.6,'Unauthorized'); raise exception 'Recorder write allowed'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',m::text,true);
 if (select count(*) from public.product_costs where product_id=p)<>2 then raise exception 'Manager cost read denied';end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if exists(select 1 from public.product_costs) then raise exception 'Unassigned read allowed'; end if;
 execute 'reset role'; execute 'set local role anon';
 begin perform count(*) from public.product_costs; raise exception 'Anonymous read allowed'; exception when insufficient_privilege then null; end;
 execute 'reset role';raise exception using errcode='ZB005',message='Rollback';
exception when sqlstate 'ZB005' then null;
end;
end $test$;
select 'PASS: historical rates, immutable history, unit/quantity checks, manager read, recorder denial, unauthorized write/read denial; fixtures rolled back' result;