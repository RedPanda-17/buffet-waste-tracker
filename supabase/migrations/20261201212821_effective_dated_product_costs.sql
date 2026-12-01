-- Append-only effective-dated USD cost schedule. No product quantities are rewritten.
create table public.product_costs(
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references public.products(id),
 effective_from date not null check(isfinite(effective_from)),
 unit text not null check(unit in ('lb','oz','count')),
 count_label text,
 unit_cost numeric not null check(unit_cost>=0 and unit_cost<=99999 and unit_cost=round(unit_cost,4)),
 note text not null check(length(btrim(note)) between 1 and 500),
 created_at timestamptz not null default now(),
 created_by uuid default auth.uid() references auth.users(id) on delete set null,
 constraint product_cost_unit_label check((unit='count' and count_label is not null and length(btrim(count_label))>0) or (unit in ('lb','oz') and count_label is null)),
 unique nulls not distinct(product_id,unit,count_label,effective_from)
);
alter table public.product_costs enable row level security;
revoke all on public.product_costs from public,anon,authenticated;
grant select on public.product_costs to authenticated;
grant insert(product_id,effective_from,unit,count_label,unit_cost,note) on public.product_costs to authenticated;
create policy product_costs_read on public.product_costs for select to authenticated using (
 exists(select 1 from public.study_admins a where a.user_id=(select auth.uid()))
 or exists(select 1 from public.location_memberships m where m.user_id=(select auth.uid()) and m.active)
);
create policy product_costs_insert on public.product_costs for insert to authenticated with check(
 exists(select 1 from public.study_admins a where a.user_id=(select auth.uid()))
);
create function waste_private.validate_product_cost() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.products p where p.id=new.product_id and p.active and p.unit=new.unit and p.count_label is not distinct from new.count_label) then
   raise exception 'Cost unit must match the current active product measurement.' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function waste_private.validate_product_cost() from public,anon,authenticated;
create trigger validate_product_cost before insert on public.product_costs for each row execute function waste_private.validate_product_cost();
