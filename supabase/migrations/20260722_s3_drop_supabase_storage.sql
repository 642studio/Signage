-- VERIDIS SIGNAGE - S3: la biblioteca multimedia se movió a Cloudflare R2
-- (ver src/services/storage/r2.ts). Las políticas del bucket de Supabase
-- Storage de S2 ya no se usan y se eliminan para no dejar superficie muerta
-- en el proyecto compartido con 642-Core. El bucket en sí se borra aparte
-- vía la Storage API (Supabase no permite DELETE directo en storage.buckets).

drop policy if exists "signage_media_objects select by tenant" on storage.objects;
drop policy if exists "signage_media_objects write internal" on storage.objects;
drop policy if exists "signage_media_objects update internal" on storage.objects;
drop policy if exists "signage_media_objects delete internal" on storage.objects;
