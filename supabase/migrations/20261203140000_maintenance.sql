-- =============================================================================
-- EverAfter · 15 · Maintenance (Phase 8)
--
-- Orphaned uploads: photos uploaded in a form that was then abandoned are never
-- referenced by any wedding, item or profile. This lists them (oldest first) so
-- the scheduled job can delete them through the Storage API, which removes the
-- underlying files. Only objects older than the grace period are returned, so a
-- form that is still being filled in is never affected.
-- =============================================================================

create function public.find_orphaned_media(p_min_age_hours integer, p_limit integer)
returns table (name text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name, o.created_at
  from storage.objects o
  where o.bucket_id = 'wedding-media'
    and o.created_at < now() - make_interval(hours => greatest(coalesce(p_min_age_hours, 24), 1))
    and not exists (select 1 from public.weddings w where w.cover_image = o.name or w.profile_image = o.name)
    and not exists (select 1 from public.wishlist_items i where i.image_url = o.name)
    and not exists (select 1 from public.profiles p where p.avatar_url = o.name)
  order by o.created_at
  limit least(greatest(coalesce(p_limit, 100), 1), 1000);
$$;

revoke all on function public.find_orphaned_media(integer, integer) from public, anon, authenticated;
grant execute on function public.find_orphaned_media(integer, integer) to service_role;
