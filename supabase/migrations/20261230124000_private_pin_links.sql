-- Replace legacy auto-enrollment. A confirmed address alone is no longer an invitation.
drop trigger enroll_boopcha_admin on auth.users;
drop function boopcha_private.enroll_administrator();

create table boopcha_private.pin_links (
  email text primary key,
  digest text unique not null check (length(digest) = 64),
  expires_at timestamptz not null,
  reset_user uuid references auth.users(id) on delete cascade
);
revoke all on boopcha_private.pin_links from public, anon, authenticated;

-- Only the linked project operator can issue links. A reissue replaces the previous digest.
create function boopcha_private.issue_pin_link(address text, fingerprint text, operation text)
returns timestamptz language plpgsql set search_path = '' as $$
declare
  member uuid;
  deadline timestamptz := now() + interval '24 hours';
begin
  if operation = 'cancel' then
    delete from boopcha_private.pin_links where email = address;
    return null;
  end if;
  select a.user_id into member from auth.users u
    join public.administrators a on a.user_id = u.id where lower(u.email) = address;
  if operation = 'reset' then
    if member is null then raise exception 'No active administrator'; end if;
  elsif operation = 'invite' then
    if exists (select 1 from auth.users where lower(email) = address) then
      raise exception 'Account already exists. Use reset only for an existing administrator.';
    end if;
  else raise exception 'Unsupported operation';
  end if;
  insert into boopcha_private.pin_links values(address, fingerprint, deadline, member)
    on conflict(email) do update set digest = excluded.digest, expires_at = excluded.expires_at,
      reset_user = excluded.reset_user;
  return deadline;
end
$$;
revoke all on function boopcha_private.issue_pin_link(text,text,text) from public, anon, authenticated;

create function public.claim_pin_link(fingerprint text)
returns table(account text, member_id uuid) language sql security invoker set search_path = '' as $$
  delete from boopcha_private.pin_links l
  where l.digest = fingerprint and l.expires_at > now()
  and (l.reset_user is null or exists (
    select 1 from public.administrators a where a.user_id = l.reset_user
  ))
  returning l.email, l.reset_user;
$$;
revoke all on function public.claim_pin_link(text) from public, anon, authenticated;
grant usage on schema boopcha_private to service_role;
grant select, delete on boopcha_private.pin_links to service_role;
grant select, insert on public.administrators to service_role;
grant execute on function public.claim_pin_link(text) to service_role;
