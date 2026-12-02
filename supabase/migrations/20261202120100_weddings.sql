-- =============================================================================
-- EverAfter · 02 · Weddings and membership
-- =============================================================================

-- Slugs that would collide with app routes or brand terms.
create function private.is_reserved_slug(p_slug text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(p_slug) = any (array[
    'admin', 'api', 'app', 'auth', 'checkout', 'contact', 'contribute', 'dashboard', 'everafter',
    'faq', 'help', 'login', 'logout', 'new', 'privacy', 'register', 'reservation', 'reserve',
    'settings', 'signup', 'support', 'terms', 'test', 'w', 'wedding', 'www'
  ]);
$$;

create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  title text check (title is null or char_length(title) between 1 and 120),
  partner_one_name text not null check (char_length(trim(partner_one_name)) between 1 and 60),
  partner_two_name text not null check (char_length(trim(partner_two_name)) between 1 and 60),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60)
    check (not private.is_reserved_slug(slug)),
  cover_image text check (cover_image is null or char_length(cover_image) <= 2048),
  profile_image text check (profile_image is null or char_length(profile_image) <= 2048),
  story text check (story is null or char_length(story) <= 2000),
  welcome_message text check (welcome_message is null or char_length(welcome_message) <= 500),
  wedding_date date,
  venue text check (venue is null or char_length(venue) <= 160),
  city text check (city is null or char_length(city) <= 80),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  is_public boolean not null default false,
  onboarding_step smallint not null default 1 check (onboarding_step between 1 and 7),
  -- Wedding detail visibility (brief §11)
  show_date boolean not null default true,
  show_venue boolean not null default true,
  show_city boolean not null default true,
  -- Contribution privacy (brief §11)
  show_contributor_names boolean not null default true,
  show_contribution_amounts boolean not null default false,
  show_guest_messages boolean not null default false,
  allow_anonymous boolean not null default true,
  -- SEO (brief §25): noindex unless the couple opts in
  allow_search_indexing boolean not null default false,
  -- Contribution limits in paise (defaults: ₹101 – ₹5,00,000; product assumption)
  min_contribution bigint not null default 10100 check (min_contribution > 0),
  max_contribution bigint not null default 50000000,
  published_at timestamptz,
  suspended_at timestamptz,
  suspension_reason text check (suspension_reason is null or char_length(suspension_reason) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint weddings_contribution_limits check (max_contribution >= min_contribution),
  constraint weddings_published_at_set check (status <> 'published' or published_at is not null)
);

comment on column public.weddings.is_public is
  'A wedding is publicly visible only when status = published AND is_public AND suspended_at IS NULL.';

create index weddings_owner_id_idx on public.weddings (owner_id);
create index weddings_published_idx on public.weddings (slug) where status = 'published' and is_public;

create trigger weddings_set_updated_at
  before update on public.weddings
  for each row execute function private.set_updated_at();

-- Stamp published_at the first time a wedding is published.
create function private.weddings_stamp_published()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger weddings_stamp_published
  before insert or update of status on public.weddings
  for each row execute function private.weddings_stamp_published();

-- -----------------------------------------------------------------------------
-- wedding_members
-- -----------------------------------------------------------------------------

create table public.wedding_members (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'partner', 'editor')),
  created_at timestamptz not null default now(),
  constraint wedding_members_unique unique (wedding_id, user_id)
);

create unique index wedding_members_one_owner on public.wedding_members (wedding_id) where role = 'owner';
create index wedding_members_user_id_idx on public.wedding_members (user_id);

-- The creator becomes the owner member in the same transaction.
create function private.weddings_add_owner_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.wedding_members (wedding_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;

create trigger weddings_add_owner_member
  after insert on public.weddings
  for each row execute function private.weddings_add_owner_member();

create function private.is_wedding_member(
  p_wedding_id uuid,
  p_roles text[] default array['owner', 'partner', 'editor']
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.wedding_members m
    join public.profiles p on p.id = m.user_id
    where m.wedding_id = p_wedding_id
      and m.user_id = (select auth.uid())
      and m.role = any (p_roles)
      and p.status = 'active'
  );
$$;

-- Profiles of people who share a wedding with the current user (partners see each other's names).
create function private.shares_wedding_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.wedding_members me
    join public.wedding_members them on them.wedding_id = me.wedding_id
    where me.user_id = (select auth.uid()) and them.user_id = p_user_id
  );
$$;

revoke all on function private.is_wedding_member(uuid, text[]), private.shares_wedding_with(uuid) from public;
grant execute on function private.is_wedding_member(uuid, text[]), private.shares_wedding_with(uuid)
  to anon, authenticated, service_role;

-- Editors may change content, but only owners/partners may publish, unpublish, change visibility or the slug.
create function private.weddings_guard_publishing()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and (new.status is distinct from old.status
          or new.is_public is distinct from old.is_public
          or new.slug is distinct from old.slug)
     and not private.is_wedding_member(old.id, array['owner', 'partner']) then
    raise exception 'Only the couple can publish, unpublish or change the address of a wedding page'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger weddings_guard_publishing
  before update on public.weddings
  for each row execute function private.weddings_guard_publishing();

-- Slug availability for onboarding (does not reveal anything beyond availability).
create function public.is_slug_available(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     and char_length(p_slug) between 3 and 60
     and not private.is_reserved_slug(p_slug)
     and not exists (select 1 from public.weddings w where w.slug = p_slug);
$$;

revoke all on function public.is_slug_available(text) from public;
grant execute on function public.is_slug_available(text) to authenticated, service_role;
