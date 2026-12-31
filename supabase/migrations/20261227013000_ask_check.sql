-- The rehearsal (function `rehearsal`) asks for the nightly check the way the planner does.
create function public.ask_check() returns void
language sql security definer set search_path = '' as $$ select private.check_payments() $$;
revoke execute on function public.ask_check() from public, anon, authenticated;
grant execute on function public.ask_check() to service_role;
