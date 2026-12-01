-- Harden the dashboard-created auto-RLS event trigger function, when present.
-- Its event trigger remains installed; browsers have no need to execute it.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
