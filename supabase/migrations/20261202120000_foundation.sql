-- =============================================================================
-- EverAfter · 01 · Foundation
-- Private helper schema, shared trigger functions, profiles and admin roles.
--
-- Conventions (docs/DATABASE_SCHEMA.md):
--   * uuid primary keys, timestamptz timestamps, money in bigint paise
--   * RLS on every table; explicit GRANTs (never rely on platform defaults)
--   * security-definer functions live in `private` (not exposed by the Data API)
--     with `set search_path = ''` and fully-qualified names
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
-- Policies call private helpers, so API roles need USAGE (the schema itself is not exposed by PostgREST).
grant usage on schema private to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Generic trigger helpers
-- -----------------------------------------------------------------------------

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Blocks UPDATE/DELETE on append-only audit tables, even for the service role.
create function private.prevent_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% on %.% is not allowed: this table is append-only', tg_op, tg_table_schema, tg_table_name
    using errcode = 'insufficient_privilege';
end;
$$;

-- Blocks DELETE on financial tables: completed records must never be removed.
create function private.prevent_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Deleting rows from %.% is not allowed; change the status instead', tg_table_schema, tg_table_name
    using errcode = 'insufficient_privilege';
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (full_name is null or char_length(full_name) between 1 and 120),
  email text check (email is null or char_length(email) <= 254),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 2048),
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{6,14}$'),
  status text not null default 'active' check (status in ('active', 'suspended')),
  suspended_at timestamptz,
  suspension_reason text check (suspension_reason is null or char_length(suspension_reason) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_suspension_consistent check ((status = 'suspended') = (suspended_at is not null))
);

comment on table public.profiles is 'One row per auth user. Created by trigger; users may edit name, avatar and phone only.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- Create a profile for every new auth user.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep the profile email in sync when a user confirms an email change.
create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- -----------------------------------------------------------------------------
-- admin_users — server-side role assignment (never client-controlled)
-- -----------------------------------------------------------------------------

create table public.admin_users (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'support')),
  created_at timestamptz not null default now()
);

comment on table public.admin_users is 'Platform administrators. Managed only with the secret key or SQL; no client write access.';

-- -----------------------------------------------------------------------------
-- Authorisation helpers used by RLS policies
-- -----------------------------------------------------------------------------

create function private.current_user_is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.status = 'active'
  );
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users a
    join public.profiles p on p.id = a.user_id
    where a.user_id = (select auth.uid()) and p.status = 'active'
  );
$$;

revoke all on function private.current_user_is_active(), private.is_admin() from public;
grant execute on function private.current_user_is_active(), private.is_admin() to anon, authenticated, service_role;
