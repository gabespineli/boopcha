-- No PIN was enrolled before adding support for multiple administrators.
delete from public.admin_pin_limits where not configured;
drop function public.reserve_pin_attempt();
alter table public.admin_pin_limits drop column singleton;
alter table public.admin_pin_limits add column account text primary key;
grant insert on public.admin_pin_limits to service_role;

create function public.reserve_pin_attempt(account_id text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.admin_pin_limits
  set attempts = case when started <= now() - interval '15 minutes' then 1 else attempts + 1 end,
      started = case when started <= now() - interval '15 minutes' then now() else started end
  where account = account_id and configured
    and (attempts < 5 or started <= now() - interval '15 minutes');
  return found;
end
$$;
revoke all on function public.reserve_pin_attempt(text) from public, anon, authenticated;
grant execute on function public.reserve_pin_attempt(text) to service_role;
