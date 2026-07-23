-- VERIDIS SIGNAGE - S4: capa comercial de Ads (inventario, planes, campañas)
--
-- Una pantalla es inventario de tiempo. SOV (share of voice) = duración_spot / frecuencia.
-- Esta capa NO reemplaza signage_playlists: agrega un modo alterno de resolución para el
-- manifest del player (ver loopBuilder.ts / manifest route), que genera el loop a partir de
-- campañas activas en vez de un playlist editado a mano. El contrato del manifest no cambia.

-- =========================
-- Inventario por pantalla (1:1)
-- =========================
create table if not exists public.signage_screen_inventory (
  screen_id uuid primary key references public.signage_screens(id) on delete cascade,
  operating_seconds_per_day integer not null default 54000, -- 15h; deriva del scheduler o manual
  house_reserve_pct numeric not null default 0.15 check (house_reserve_pct between 0 and 0.5),
  base_loop_seconds integer not null default 300,
  updated_at timestamptz not null default now()
);

-- =========================
-- Catálogo de planes (parametrizable, no hardcodear en código)
-- =========================
create table if not exists public.signage_ad_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  target_frequency_seconds integer not null,
  base_price_mxn numeric not null,
  sort_order integer not null default 0,
  active boolean not null default true
);

-- =========================
-- Campañas (anunciante corriendo en una pantalla)
-- =========================
create table if not exists public.signage_ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  screen_id uuid not null references public.signage_screens(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  media_id uuid not null references public.signage_media(id),
  plan_id uuid references public.signage_ad_plans(id),
  spot_duration_seconds numeric not null default 10,
  target_frequency_seconds integer,
  sov_pct numeric,
  slots_per_loop integer,
  category text,
  is_category_exclusive boolean not null default false,
  price_mxn numeric not null default 0,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'paused', 'ended')),
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ad_campaigns_screen on public.signage_ad_campaigns(screen_id, status);
create index if not exists idx_ad_campaigns_client on public.signage_ad_campaigns(client_id);

-- Exclusividad por giro: solo una campaña activa por (pantalla, categoría) cuando es exclusiva
create unique index if not exists uniq_exclusive_category_per_screen
  on public.signage_ad_campaigns(screen_id, category)
  where status = 'active' and is_category_exclusive = true;

-- =========================
-- updated_at triggers
-- =========================
drop trigger if exists trg_signage_screen_inventory_updated_at on public.signage_screen_inventory;
create trigger trg_signage_screen_inventory_updated_at
before update on public.signage_screen_inventory
for each row execute function public.set_updated_at();

drop trigger if exists trg_signage_ad_campaigns_updated_at on public.signage_ad_campaigns;
create trigger trg_signage_ad_campaigns_updated_at
before update on public.signage_ad_campaigns
for each row execute function public.set_updated_at();

-- =========================
-- RLS
-- =========================
alter table public.signage_screen_inventory enable row level security;
alter table public.signage_ad_plans enable row level security;
alter table public.signage_ad_campaigns enable row level security;

create policy "signage_screen_inventory read by tenant" on public.signage_screen_inventory
for select using (
  public.is_worker_or_admin()
  or exists (
    select 1 from public.signage_screens s
    where s.id = screen_id and public.has_client_membership(s.client_id)
  )
);
create policy "signage_screen_inventory write internal" on public.signage_screen_inventory
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

-- Catálogo de planes: cualquier usuario autenticado (no anon) puede leerlo (para cotizar),
-- solo worker/admin lo edita. current_app_role() no sirve aquí: su coalesce a 'viewer'
-- lo hace devolver un valor incluso sin sesión, así que se checa auth.role() directo.
create policy "signage_ad_plans read all" on public.signage_ad_plans
for select using (auth.role() = 'authenticated');
create policy "signage_ad_plans write internal" on public.signage_ad_plans
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

create policy "signage_ad_campaigns read by tenant" on public.signage_ad_campaigns
for select using (public.is_worker_or_admin() or public.has_client_membership(client_id));
create policy "signage_ad_campaigns write internal" on public.signage_ad_campaigns
for all using (public.is_worker_or_admin()) with check (public.is_worker_or_admin());

-- =========================
-- Seed: tarifario base (spot 10s, +IVA/mes) — parametrizable desde signage_ad_plans, no en código
-- =========================
insert into public.signage_ad_plans (name, target_frequency_seconds, base_price_mxn, sort_order)
values
  ('Standard', 300, 2800, 1),
  ('Business', 120, 5500, 2),
  ('Elite', 60, 9900, 3)
on conflict do nothing;
