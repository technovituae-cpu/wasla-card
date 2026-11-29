-- Wasla 0006: photo uploads use upsert, which needs a read policy on storage.objects.
drop policy if exists "wasla photos read" on storage.objects;
create policy "wasla photos read" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
