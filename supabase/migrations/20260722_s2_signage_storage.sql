-- VERIDIS SIGNAGE - S2: bucket de Storage para la biblioteca multimedia
--
-- Bucket privado: el acceso a los objetos se controla con RLS igual que las
-- tablas (is_worker_or_admin() o has_client_membership()). La convención de
-- rutas es "<client_id>/<archivo>" y "<client_id>/thumbnails/<archivo>" —
-- storage.foldername(name) da el primer segmento (client_id) para RLS.

insert into storage.buckets (id, name, public)
values ('signage-media', 'signage-media', false)
on conflict (id) do nothing;

drop policy if exists "signage_media_objects select by tenant" on storage.objects;
create policy "signage_media_objects select by tenant"
on storage.objects
for select
using (
  bucket_id = 'signage-media'
  and (
    public.is_worker_or_admin()
    or public.has_client_membership((storage.foldername(name))[1]::uuid)
  )
);

drop policy if exists "signage_media_objects write internal" on storage.objects;
create policy "signage_media_objects write internal"
on storage.objects
for insert
with check (bucket_id = 'signage-media' and public.is_worker_or_admin());

drop policy if exists "signage_media_objects update internal" on storage.objects;
create policy "signage_media_objects update internal"
on storage.objects
for update
using (bucket_id = 'signage-media' and public.is_worker_or_admin())
with check (bucket_id = 'signage-media' and public.is_worker_or_admin());

drop policy if exists "signage_media_objects delete internal" on storage.objects;
create policy "signage_media_objects delete internal"
on storage.objects
for delete
using (bucket_id = 'signage-media' and public.is_worker_or_admin());
