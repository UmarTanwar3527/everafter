-- =============================================================================
-- EverAfter · 06 · Notifications, reports, admin audit log, rate limiting
-- =============================================================================

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid references public.weddings (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (char_length(type) between 1 and 60),
  title text not null check (char_length(title) between 1 and 160),
  body text check (body is null or char_length(body) <= 2000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_recipient_idx on public.notifications (recipient_id, is_read, created_at desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  -- Reports survive if a wedding is later removed.
  wedding_id uuid references public.weddings (id) on delete set null,
  reporter_email text check (reporter_email is null or private.is_plausible_email(reporter_email)),
  reason text not null check (reason in ('spam', 'fraud', 'inappropriate', 'impersonation', 'other')),
  description text check (description is null or char_length(description) <= 2000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'actioned', 'dismissed')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  resolution_notes text check (resolution_notes is null or char_length(resolution_notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reports_status_idx on public.reports (status, created_at desc);
create index reports_wedding_idx on public.reports (wedding_id);

create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function private.set_updated_at();

-- Every admin decision is recorded (brief §17).
create table public.admin_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) between 1 and 80),
  target_type text not null
    check (target_type in ('user', 'wedding', 'wishlist_item', 'payment', 'contribution', 'reservation', 'report', 'category')),
  target_id uuid,
  reason text check (reason is null or char_length(reason) <= 1000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index admin_actions_target_idx on public.admin_actions (target_type, target_id);
create index admin_actions_created_idx on public.admin_actions (created_at desc);

create trigger admin_actions_append_only
  before update or delete on public.admin_actions
  for each row execute function private.prevent_mutation();

-- -----------------------------------------------------------------------------
-- Rate limiting (fixed window). Keys are hashed by the caller, e.g. sha256(ip || route).
-- -----------------------------------------------------------------------------

create table public.rate_limits (
  key text not null check (char_length(key) between 1 and 200),
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

create function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit configuration' using errcode = 'invalid_parameter_value';
  end if;

  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into v_count;

  -- Opportunistic clean-up of expired windows for this key.
  delete from public.rate_limits where key = p_key and window_start < v_window;

  return v_count <= p_limit;
end;
$$;

comment on function public.check_rate_limit(text, integer, integer) is
  'Returns true when the call is within the limit. Server-only (secret key); not executable by anon/authenticated.';

revoke all on function public.check_rate_limit(text, integer, integer) from public;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
