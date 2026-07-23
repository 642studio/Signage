-- VERIDIS SIGNAGE - S1: schema base (Fase 1 / MVP)
--
-- Requiere que el proyecto Supabase ya tenga aplicadas las migraciones de
-- 642-Core (public.clients, public.profiles, public.app_role,
-- public.current_app_role(), public.is_worker_or_admin(),
-- public.has_client_membership()). Signage NO redefine auth ni tenants:
-- reusa las mismas tablas/funciones para compartir SSO real.

create extension if not exists pgcrypto;

-- =========================
-- Grupos y pantallas
-- =========================
create table if not exists public.signage_screen_groups (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_signage_screen_groups_client on public.signage_screen_groups(client_id);

create table if not exists public.signage_screens (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  group_id uuid references public.signage_screen_groups(id) on delete set null,
  name text not null,
  device_uuid uuid not null default gen_random_uuid(),
  location text,
  resolution_width integer,
  resolution_height integer,
  orientation text not null default 'landscape' check (orientation in ('landscape', 'portrait')),
  os text,
  os_version text,
  player_version text,
  ip_address inet,
  mac_address text,
  timezone text not null default 'America/Mexico_City',
  status text not null default 'unregistered' check (status in ('unregistered', 'online', 'offline', 'error')),
  last_heartbeat_at timestamptz,
  active_playlist_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (device_uuid)
);
create index if not exists idx_signage_screens_client on public.signage_screens(client_id);
create index if not exists idx_signage_screens_group on public.signage_screens(group_id);

create table if not exists public.signage_screen_heartbeats (
  id bigserial primary key,
  screen_id uuid not null references public.signage_screens(id) on delete cascade,
  cpu_percent numeric,
  ram_percent numeric,
  disk_percent numeric,
  temperature_c numeric,
  fps numeric,
  network_ok boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_signage_screen_heartbeats_screen on public.signage_screen_heartbeats(screen_id, created_at desc);

-- =========================
-- Biblioteca multimedia
-- =========================
create table if not exists public.signage_media_folders (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  parent_folder_id uuid references public.signage_media_folders(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_signage_media_folders_client on public.signage_media_folders(client_id);
create index if not exists idx_signage_media_folders_parent on public.signage_media_folders(parent_folder_id);

create table if not exists public.signage_media (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  folder_id uuid references public.signage_media_folders(id) on delete set null,
  type text not null check (type in ('image', 'video', 'gif', 'pdf', 'audio', 'html', 'youtube', 'rss', 'other')),
  name text not null,
  storage_path text,
  external_url text,
  thumbnail_url text,
  duration_seconds numeric,
  width integer,
  height integer,
  codec text,
  size_bytes bigint,
  checksum text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_signage_media_client on public.signage_media(client_id);
create index if not exists idx_signage_media_folder on public.signage_media(folder_id);

-- =========================
-- Playlists
-- =========================
create table if not exists public.signage_playlists (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  loop boolean not null default true,
  shuffle boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_signage_playlists_client on public.signage_playlists(client_id);

create table if not exists public.signage_playlist_items (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.signage_playlists(id) on delete cascade,
  media_id uuid not null references public.signage_media(id) on delete cascade,
  position integer not null default 0,
  duration_seconds numeric,
  transition text not null default 'none',
  weight integer not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists idx_signage_playlist_items_playlist on public.signage_playlist_items(playlist_id, position);

alter table public.signage_screens
  add constraint signage_screens_active_playlist_fkey
  foreign key (active_playlist_id) references public.signage_playlists(id) on delete set null;

-- =========================
-- Scheduler
-- =========================
create table if not exists public.signage_schedules (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  playlist_id uuid not null references public.signage_playlists(id) on delete cascade,
  screen_id uuid references public.signage_screens(id) on delete cascade,
  group_id uuid references public.signage_screen_groups(id) on delete cascade,
  days_of_week smallint[] not null default '{0,1,2,3,4,5,6}',
  start_time time not null,
  end_time time not null,
  starts_on date,
  ends_on date,
  timezone text not null default 'America/Mexico_City',
  priority integer not null default 0,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint signage_schedules_target_check check (screen_id is not null or group_id is not null)
);
create index if not exists idx_signage_schedules_client on public.signage_schedules(client_id);
create index if not exists idx_signage_schedules_screen on public.signage_schedules(screen_id);
create index if not exists idx_signage_schedules_group on public.signage_schedules(group_id);

-- =========================
-- updated_at triggers (reusa public.set_updated_at() de 642-Core)
-- =========================
drop trigger if exists trg_signage_screen_groups_updated_at on public.signage_screen_groups;
create trigger trg_signage_screen_groups_updated_at
before update on public.signage_screen_groups
for each row execute function public.set_updated_at();

drop trigger if exists trg_signage_screens_updated_at on public.signage_screens;
create trigger trg_signage_screens_updated_at
before update on public.signage_screens
for each row execute function public.set_updated_at();

drop trigger if exists trg_signage_media_folders_updated_at on public.signage_media_folders;
create trigger trg_signage_media_folders_updated_at
before update on public.signage_media_folders
for each row execute function public.set_updated_at();

drop trigger if exists trg_signage_media_updated_at on public.signage_media;
create trigger trg_signage_media_updated_at
before update on public.signage_media
for each row execute function public.set_updated_at();

drop trigger if exists trg_signage_playlists_updated_at on public.signage_playlists;
create trigger trg_signage_playlists_updated_at
before update on public.signage_playlists
for each row execute function public.set_updated_at();

drop trigger if exists trg_signage_schedules_updated_at on public.signage_schedules;
create trigger trg_signage_schedules_updated_at
before update on public.signage_schedules
for each row execute function public.set_updated_at();

-- =========================
-- RLS: mismo patrón tenant que 642-Core
-- (is_worker_or_admin() ve todo, clientes solo su propio client_id)
-- =========================
alter table public.signage_screen_groups enable row level security;
alter table public.signage_screens enable row level security;
alter table public.signage_screen_heartbeats enable row level security;
alter table public.signage_media_folders enable row level security;
alter table public.signage_media enable row level security;
alter table public.signage_playlists enable row level security;
alter table public.signage_playlist_items enable row level security;
alter table public.signage_schedules enable row level security;

create policy "signage_screen_groups read by tenant" on public.signage_screen_groups
for select using (public.is_worker_or_admin() or public.has_client_membership(client_id));
create policy "signage_screen_groups write internal" on public.signage_screen_groups
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

create policy "signage_screens read by tenant" on public.signage_screens
for select using (public.is_worker_or_admin() or public.has_client_membership(client_id));
create policy "signage_screens write internal" on public.signage_screens
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

create policy "signage_screen_heartbeats read by tenant" on public.signage_screen_heartbeats
for select using (
  public.is_worker_or_admin()
  or exists (
    select 1 from public.signage_screens s
    where s.id = screen_id and public.has_client_membership(s.client_id)
  )
);
create policy "signage_screen_heartbeats write internal" on public.signage_screen_heartbeats
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

create policy "signage_media_folders read by tenant" on public.signage_media_folders
for select using (public.is_worker_or_admin() or public.has_client_membership(client_id));
create policy "signage_media_folders write internal" on public.signage_media_folders
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

create policy "signage_media read by tenant" on public.signage_media
for select using (public.is_worker_or_admin() or public.has_client_membership(client_id));
create policy "signage_media write internal" on public.signage_media
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

create policy "signage_playlists read by tenant" on public.signage_playlists
for select using (public.is_worker_or_admin() or public.has_client_membership(client_id));
create policy "signage_playlists write internal" on public.signage_playlists
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

create policy "signage_playlist_items read by tenant" on public.signage_playlist_items
for select using (
  public.is_worker_or_admin()
  or exists (
    select 1 from public.signage_playlists p
    where p.id = playlist_id and public.has_client_membership(p.client_id)
  )
);
create policy "signage_playlist_items write internal" on public.signage_playlist_items
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

create policy "signage_schedules read by tenant" on public.signage_schedules
for select using (public.is_worker_or_admin() or public.has_client_membership(client_id));
create policy "signage_schedules write internal" on public.signage_schedules
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());
