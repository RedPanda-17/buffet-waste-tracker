-- Draft products can be priced before activation. Rates remain append-only.
create or replace function waste_private.validate_product_cost() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.products p where p.id=new.product_id and p.unit=new.unit and p.count_label is not distinct from new.count_label) then
   raise exception 'Cost unit must match the product measurement.' using errcode='23514';
 end if;
 return new;
end $$;
create function waste_private.require_active_product_cost() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.active and not exists(select 1 from public.product_costs c where c.product_id=new.id and c.unit=new.unit and c.count_label is not distinct from new.count_label and c.effective_from<=(now() at time zone 'America/Chicago')::date) then
   raise exception 'Save the product inactive, add an effective cost in Product costs, then activate it.' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function waste_private.require_active_product_cost() from public,anon,authenticated;
create trigger require_active_product_cost before insert or update of active,unit,count_label on public.products for each row execute function waste_private.require_active_product_cost();
create function waste_private.require_entry_cost() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.waste_logs l join public.product_costs c on c.product_id=new.product_id and c.unit=new.unit_snapshot and c.count_label is not distinct from new.count_label_snapshot and c.effective_from<=l.business_date where l.id=new.log_id) then
  raise exception 'A selected product has no effective cost for this business date. Ask the administrator to configure its cost before submitting.' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function waste_private.require_entry_cost() from public,anon,authenticated;
create trigger require_entry_cost before insert on public.waste_entries for each row execute function waste_private.require_entry_cost();
