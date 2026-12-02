-- =============================================================================
-- EverAfter · 09 · Storage for wedding media
--
-- Bucket `wedding-media` is public-read by exact URL (needed for CDN delivery and
-- social previews); object names are random UUIDs, so draft media is unlisted but
-- not secret. Listing and all writes are restricted:
--   weddings/<wedding_id>/<uuid>.<ext>  — wedding members only
--   users/<user_id>/<uuid>.<ext>        — that user only (profile photo)
-- Size and type limits are enforced by the bucket and re-checked server-side.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wedding-media',
  'wedding-media',
  true,
  8388608, -- 8 MiB
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function private.try_uuid(p_value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_value::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

grant execute on function private.try_uuid(text) to anon, authenticated, service_role;

create function private.can_manage_media(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case (storage.foldername(p_object_name))[1]
    when 'weddings' then
      private.is_wedding_member(private.try_uuid((storage.foldername(p_object_name))[2]))
    when 'users' then
      (storage.foldername(p_object_name))[2] = (select auth.uid())::text
      and private.current_user_is_active()
    else false
  end;
$$;

revoke all on function private.can_manage_media(text) from public;
grant execute on function private.can_manage_media(text) to authenticated, service_role;

create policy "wedding-media: members list their files" on storage.objects
  for select to authenticated
  using (bucket_id = 'wedding-media' and private.can_manage_media(name));

create policy "wedding-media: members upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'wedding-media' and private.can_manage_media(name));

create policy "wedding-media: members replace" on storage.objects
  for update to authenticated
  using (bucket_id = 'wedding-media' and private.can_manage_media(name))
  with check (bucket_id = 'wedding-media' and private.can_manage_media(name));

create policy "wedding-media: members delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'wedding-media' and private.can_manage_media(name));
