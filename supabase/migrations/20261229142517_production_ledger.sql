create schema if not exists boopcha_private;
revoke all on schema boopcha_private from public, anon, authenticated;

-- Provisioned out of band. Consume each invitation once, only on verified email.
create table boopcha_private.invites (email text primary key);
revoke all on boopcha_private.invites from public, anon, authenticated;

create function boopcha_private.enroll_administrator()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    delete from boopcha_private.invites where email = lower(new.email);
    if found then
      insert into public.administrators(user_id) values(new.id) on conflict do nothing;
    end if;
  end if;
  return new;
end
$$;
revoke all on function boopcha_private.enroll_administrator() from public, anon, authenticated;
create trigger enroll_boopcha_admin after insert or update of email_confirmed_at, email on auth.users
for each row execute function boopcha_private.enroll_administrator();

-- One atomic revision across sales, expenses, events, products, and stock.
-- Concurrent writers choosing the same revision conflict instead of overwriting.
create table public.dashboard_revisions (
  revision integer primary key check (revision > 0),
  created_at timestamptz not null default now(),
  author uuid default auth.uid(),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload ?& array['ledger','events','rates','products']
    and jsonb_typeof(payload->'events') = 'array'
    and jsonb_typeof(payload->'rates') = 'array'
    and jsonb_typeof(payload->'products') = 'array'
    and jsonb_typeof(payload->'ledger') = 'object'
    and (payload->'ledger') ?& array['orders','expenses','adjustments']
    and jsonb_typeof(payload#>'{ledger,orders}') = 'array'
    and jsonb_typeof(payload#>'{ledger,expenses}') = 'array'
    and jsonb_typeof(payload#>'{ledger,adjustments}') = 'object'
  )
);
alter table public.dashboard_revisions enable row level security;
revoke all on public.dashboard_revisions from public, anon, authenticated;
grant select, insert(revision,payload) on public.dashboard_revisions to authenticated;
create policy read_dashboard on public.dashboard_revisions for select to authenticated
  using (exists (select 1 from public.administrators where user_id = (select auth.uid())));
create policy append_dashboard on public.dashboard_revisions for insert to authenticated
  with check (author = (select auth.uid()) and exists (
    select 1 from public.administrators where user_id = (select auth.uid())
  ));

create function boopcha_private.check_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.revision <> coalesce((select max(revision) from public.dashboard_revisions), 0) + 1 then
    raise exception 'Stale dashboard revision' using errcode = '40001';
  end if;
  return new;
end
$$;
revoke all on function boopcha_private.check_revision() from public, anon, authenticated;
create trigger check_dashboard_revision before insert on public.dashboard_revisions
for each row execute function boopcha_private.check_revision();
