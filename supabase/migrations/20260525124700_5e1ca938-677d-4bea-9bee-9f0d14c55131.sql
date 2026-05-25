
-- Fix function search_path
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

-- handle_new_user already had search_path set, keep it; revoke broad execute
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Restrict storage listing: drop broad select policy, replace with owner-only list + public per-object read is fine via getPublicUrl
drop policy if exists "property photos public read" on storage.objects;

create policy "property photos owner select" on storage.objects
  for select using (
    bucket_id = 'property-photos'
    and (storage.foldername(name))[1] = coalesce(auth.uid()::text,'')
  );
