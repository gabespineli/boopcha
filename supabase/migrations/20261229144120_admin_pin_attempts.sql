-- Server-only, single-administrator PIN budget shared across deployment instances.
create table public.admin_pin_limits (
  singleton boolean primary key default true check (singleton),
  started timestamptz not null default now(),
  attempts integer not null default 0,
  configured boolean not null default false
);
alter table public.admin_pin_limits enable row level security;
revoke all on public.admin_pin_limits from public, anon, authenticated;
grant select, update on public.admin_pin_limits to service_role;
insert into public.admin_pin_limits(singleton) values(true);

create function public.reserve_pin_attempt()
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.admin_pin_limits
  set attempts = case when started <= now() - interval '15 minutes' then 1 else attempts + 1 end,
      started = case when started <= now() - interval '15 minutes' then now() else started end
  where singleton and configured
    and (attempts < 5 or started <= now() - interval '15 minutes');
  return found;
end
$$;
revoke all on function public.reserve_pin_attempt() from public, anon, authenticated;
grant execute on function public.reserve_pin_attempt() to service_role;
