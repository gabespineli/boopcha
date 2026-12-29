create table public.administrators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.administrators enable row level security;
revoke all on public.administrators from public, anon, authenticated;
grant select on public.administrators to authenticated;

create policy "Read own dashboard membership"
  on public.administrators for select to authenticated
  using ((select auth.uid()) = user_id);
