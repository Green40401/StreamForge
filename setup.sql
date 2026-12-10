-- StreamForge: run this once in Supabase > SQL Editor > New query

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'user' check (role in ('admin','user')),
  created_at timestamptz not null default now()
);

-- Generic store used for flows, comments/tasks and access requests
create table public.kv (
  coll text not null,
  id text not null,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);

alter table public.profiles enable row level security;
alter table public.kv enable row level security;

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.kv to authenticated;
grant insert on public.kv to anon;
grant select, insert, update, delete on public.profiles, public.kv to service_role;

create function public.is_member() returns boolean
language sql security definer stable set search_path = public
as $$ select exists (select 1 from profiles where id = auth.uid()) $$;

create function public.is_admin() returns boolean
language sql security definer stable set search_path = public
as $$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

-- profiles: members can read; writes happen only through the admin-user edge function
create policy "members read profiles" on public.profiles
  for select to authenticated using (public.is_member());

-- flows, notes, config: any active member
create policy "members use kv" on public.kv
  for all to authenticated
  using (coll in ('flows','notes','config') and public.is_member())
  with check (coll in ('flows','notes','config') and public.is_member());

-- access requests: anyone may submit, only admins may read or delete
create policy "anyone requests access" on public.kv
  for insert to anon, authenticated
  with check (coll = 'requests' and data->>'type' = 'access');
create policy "admins manage requests" on public.kv
  for all to authenticated
  using (coll = 'requests' and public.is_admin())
  with check (coll = 'requests' and public.is_admin());

-- live updates for the editor and the Comments & Tasks panel
alter publication supabase_realtime add table public.kv, public.profiles;

-- FIRST ADMIN: create the user first (Authentication > Users > Add user > tick "Auto Confirm User"),
-- then put that same email below and run this statement.
insert into public.profiles (id, email, role)
select id, lower(email), 'admin' from auth.users where email = 'foundersoffice.ng@gmail.com';
