-- =============================================================================
-- EverAfter · 19 · Wedding invitations (partners and editors)
--
-- The owner invites someone by email to help manage the wedding:
--   partner  the other half of the couple — content, publishing and the page address
--   editor   content only (publishing is blocked by weddings_guard_publishing)
-- The invitee opens a secret link, signs in with the invited email and accepts; only then do they
-- become a wedding member.
--
--   * The link token is derived on the server from the invitation id (HMAC with APP_SECRET); only
--     its SHA-256 is stored, and that column is never granted to API roles.
--   * Only the owner creates or revokes invitations (matches the owner-only wedding_members insert
--     policy). Members can see the wedding's invitations; nobody else can.
--   * Accepting requires the signed-in account's email to match the invitation, so a forwarded link
--     is useless to anyone else.
--   * Invitations expire after 7 days. A wedding holds at most 10 people: members plus open
--     invitations. Re-inviting the same email replaces the open invitation (new link, new expiry).
--   * States: pending → accepted | revoked. "expired" is derived from expires_at.
-- =============================================================================

create table public.wedding_invitations (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  email text not null check (private.is_plausible_email(email) and email = lower(email)),
  role text not null check (role in ('partner', 'editor')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  invited_by uuid references public.profiles (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  expires_at timestamptz not null,
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wedding_invitations_accepted_consistent check ((status = 'accepted') = (accepted_at is not null)),
  constraint wedding_invitations_revoked_consistent check ((status = 'revoked') = (revoked_at is not null)),
  constraint wedding_invitations_expiry check (
    expires_at > created_at and expires_at <= created_at + interval '30 days'
  )
);

comment on table public.wedding_invitations is
  'Invitations to help manage a wedding (partner or editor). Created and revoked by the owner; accepted by the invited email.';

-- One open invitation per person per wedding.
create unique index wedding_invitations_one_pending on public.wedding_invitations (wedding_id, email)
  where status = 'pending';
create index wedding_invitations_wedding_idx on public.wedding_invitations (wedding_id, created_at desc);

create trigger wedding_invitations_set_updated_at
  before update on public.wedding_invitations
  for each row execute function private.set_updated_at();

alter table public.wedding_invitations enable row level security;

revoke all on public.wedding_invitations from anon, authenticated;
-- Every column except token_hash. All writes go through the functions below.
grant select (
  id, wedding_id, email, role, invited_by, status, expires_at,
  accepted_by, accepted_at, revoked_at, created_at, updated_at
) on public.wedding_invitations to authenticated;
grant all on public.wedding_invitations to service_role;

create policy wedding_invitations_select on public.wedding_invitations
  for select to authenticated
  using (private.is_wedding_member(wedding_id) or (select private.is_admin()));

-- -----------------------------------------------------------------------------
-- Owner: invite
-- -----------------------------------------------------------------------------

/*
  outcome: created | not_allowed | already_member | limit_reached
  The id is chosen by the server: the link token is derived from it (src/lib/security/tokens.ts).
*/
create function public.create_wedding_invitation(
  p_invitation_id uuid,
  p_wedding_id uuid,
  p_email text,
  p_role text,
  p_token_hash text
)
returns table (outcome text, invitation_id uuid, expires_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_email text := lower(trim(p_email));
  v_people integer;
  v_id uuid;
  v_expires timestamptz;
begin
  if p_invitation_id is null then
    raise exception 'An invitation id is required' using errcode = 'invalid_parameter_value';
  end if;
  if p_role is null or p_role not in ('partner', 'editor') then
    raise exception 'Unsupported invitation role %', p_role using errcode = 'invalid_parameter_value';
  end if;

  -- Serialise invitations of this wedding, so the people limit holds under concurrent invites.
  perform 1 from public.weddings where id = p_wedding_id for update;
  if not found or not private.is_wedding_member(p_wedding_id, array['owner']) then
    return query select 'not_allowed'::text, null::uuid, null::timestamptz;
    return;
  end if;

  if exists (
    select 1
    from public.wedding_members m
    join public.profiles p on p.id = m.user_id
    where m.wedding_id = p_wedding_id and lower(p.email) = v_email
  ) then
    return query select 'already_member'::text, null::uuid, null::timestamptz;
    return;
  end if;

  -- Re-inviting replaces the open invitation, so it never counts twice towards the limit.
  update public.wedding_invitations
     set status = 'revoked', revoked_at = now()
   where wedding_id = p_wedding_id and email = v_email and status = 'pending';

  select
    (select count(*) from public.wedding_members m where m.wedding_id = p_wedding_id)
    + (select count(*) from public.wedding_invitations i
        where i.wedding_id = p_wedding_id and i.status = 'pending' and i.expires_at > now())
  into v_people;
  if v_people >= 10 then
    return query select 'limit_reached'::text, null::uuid, null::timestamptz;
    return;
  end if;

  insert into public.wedding_invitations (id, wedding_id, email, role, token_hash, invited_by, expires_at)
  values (p_invitation_id, p_wedding_id, v_email, p_role, p_token_hash, (select auth.uid()), now() + interval '7 days')
  returning id, wedding_invitations.expires_at into v_id, v_expires;

  return query select 'created'::text, v_id, v_expires;
end;
$$;

-- outcome: applied | not_found | not_allowed (no longer open)
create function public.revoke_wedding_invitation(p_invitation_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_invitation public.wedding_invitations%rowtype;
begin
  select * into v_invitation from public.wedding_invitations where id = p_invitation_id for update;
  if not found or not private.is_wedding_member(v_invitation.wedding_id, array['owner']) then
    return 'not_found';
  end if;
  if v_invitation.status <> 'pending' then
    return 'not_allowed';
  end if;
  update public.wedding_invitations
     set status = 'revoked', revoked_at = now()
   where id = v_invitation.id;
  return 'applied';
end;
$$;

-- -----------------------------------------------------------------------------
-- Invitee: read and accept with the link
-- -----------------------------------------------------------------------------

-- What the link holder may see: the couple, the role, who invited them (first name) and the email
-- to sign in with. The token is 256 bits, so the link itself is the capability.
create function public.get_wedding_invitation(p_token_hash text)
returns table (
  id uuid,
  wedding_id uuid,
  email text,
  role text,
  status text,
  expires_at timestamptz,
  partner_one_name text,
  partner_two_name text,
  inviter_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.id,
    i.wedding_id,
    i.email,
    i.role,
    case when i.status = 'pending' and i.expires_at <= now() then 'expired' else i.status end,
    i.expires_at,
    w.partner_one_name,
    w.partner_two_name,
    nullif(split_part(trim(coalesce(p.full_name, '')), ' ', 1), '')
  from public.wedding_invitations i
  join public.weddings w on w.id = i.wedding_id
  left join public.profiles p on p.id = i.invited_by
  where i.token_hash = p_token_hash;
$$;

/*
  outcome:
    accepted        the caller is now a member with the invitation's role
    already_member  the caller was already a member (their role is unchanged); the invitation is closed
    not_found       no invitation for this link
    expired | revoked
    used            accepted by someone else
    wrong_account   signed in with a different email than the one invited
    not_allowed     not signed in, or the account is suspended
*/
create function public.accept_wedding_invitation(p_token_hash text)
returns table (outcome text, wedding_id uuid, role text, invitation_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := (select auth.uid());
  v_profile public.profiles%rowtype;
  v_invitation public.wedding_invitations%rowtype;
  v_role text;
begin
  if v_user is null then
    return query select 'not_allowed'::text, null::uuid, null::text, null::uuid;
    return;
  end if;
  select * into v_profile from public.profiles where id = v_user;
  if not found or v_profile.status <> 'active' then
    return query select 'not_allowed'::text, null::uuid, null::text, null::uuid;
    return;
  end if;

  select * into v_invitation from public.wedding_invitations where token_hash = p_token_hash for update;
  if not found then
    return query select 'not_found'::text, null::uuid, null::text, null::uuid;
    return;
  end if;

  if v_invitation.status = 'accepted' then
    if v_invitation.accepted_by = v_user then
      return query select 'already_member'::text, v_invitation.wedding_id, v_invitation.role, v_invitation.id;
    else
      return query select 'used'::text, null::uuid, null::text, v_invitation.id;
    end if;
    return;
  end if;
  if v_invitation.status = 'revoked' then
    return query select 'revoked'::text, null::uuid, null::text, v_invitation.id;
    return;
  end if;
  if v_invitation.expires_at <= now() then
    return query select 'expired'::text, null::uuid, null::text, v_invitation.id;
    return;
  end if;
  if lower(coalesce(v_profile.email, '')) <> v_invitation.email then
    return query select 'wrong_account'::text, null::uuid, null::text, v_invitation.id;
    return;
  end if;

  select m.role into v_role
  from public.wedding_members m
  where m.wedding_id = v_invitation.wedding_id and m.user_id = v_user;

  if v_role is null then
    insert into public.wedding_members (wedding_id, user_id, role)
    values (v_invitation.wedding_id, v_user, v_invitation.role);
  end if;

  update public.wedding_invitations
     set status = 'accepted', accepted_at = now(), accepted_by = v_user
   where id = v_invitation.id;

  return query select
    case when v_role is null then 'accepted' else 'already_member' end,
    v_invitation.wedding_id,
    coalesce(v_role, v_invitation.role),
    v_invitation.id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Privileges
-- -----------------------------------------------------------------------------

revoke all on function
  public.create_wedding_invitation(uuid, uuid, text, text, text),
  public.revoke_wedding_invitation(uuid),
  public.get_wedding_invitation(text),
  public.accept_wedding_invitation(text)
from public, anon, authenticated;

grant execute on function
  public.create_wedding_invitation(uuid, uuid, text, text, text),
  public.revoke_wedding_invitation(uuid),
  public.accept_wedding_invitation(text)
to authenticated, service_role;

-- Signed-out invitees see who invited them before they sign in or create an account.
grant execute on function public.get_wedding_invitation(text) to anon, authenticated, service_role;
