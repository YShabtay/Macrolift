-- MacroLift, stage 1: one row per user holding the app data. Run once in Supabase -> SQL Editor. Safe to run again.

create table if not exists public.user_states (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  -- Progress photos stay on the device at this stage, so a real profile is far below this.
  constraint user_states_size check (pg_column_size(data) < 5000000)
);

-- Row level security: a signed-in user can reach only their own row, whatever the browser asks for.
alter table public.user_states enable row level security;

drop policy if exists "read own data" on public.user_states;
create policy "read own data" on public.user_states for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "add own data" on public.user_states;
create policy "add own data" on public.user_states for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "change own data" on public.user_states;
create policy "change own data" on public.user_states for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "delete own data" on public.user_states;
create policy "delete own data" on public.user_states for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.user_states from anon;
grant select, insert, update, delete on public.user_states to authenticated;

-- The server, not the phone's clock, says when the row last changed: this is how two devices are compared.
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists user_states_touch on public.user_states;
create trigger user_states_touch before insert or update on public.user_states for each row execute function public.touch_updated_at();

-- Roles. No row means a regular user. The app can only READ its own role: roles are given from this SQL editor alone,
-- so nobody can make themselves an admin from the browser.
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'coach', 'admin'))
);

alter table public.user_roles enable row level security;

drop policy if exists "read own role" on public.user_roles;
create policy "read own role" on public.user_roles for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;

-- Making yourself the admin (after signing up in the app): run this by itself, with your own email in place of the placeholder.
-- insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = 'YOUR_EMAIL'
--   on conflict (user_id) do update set role = 'admin';
