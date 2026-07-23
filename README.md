# Veridis Signage

Plataforma profesional de digital signage del ecosistema **VERIDIS** (642 Studio): administración
centralizada de pantallas, kioscos, menús digitales, video walls y señalización corporativa,
con reproducción **offline-first** en el player.

Ver el documento de arquitectura completo para la visión de producto, los 18 módulos y el roadmap
de fases (Fase 1 MVP → Fase 4 IA/Deportes/Smart Cities).

## Relación con el ecosistema VERIDIS

Signage **no es un producto aislado**. Vive en su propio repo y subdominio, pero comparte
infraestructura con [`642-core-main`](https://github.com/642studio/642-Core-main):

- **Mismo proyecto Supabase**: reusa `auth.users`, `public.profiles` (roles) y
  `public.client_memberships` (multi-tenant). No hay un sistema de login propio — el SSO es real
  porque es literalmente la misma sesión.
- **Mismas funciones de RLS**: `public.current_app_role()`, `public.is_worker_or_admin()` y
  `public.has_client_membership(client_id)` ya existen en el proyecto compartido; las tablas de
  Signage solo las reutilizan (ver `supabase/migrations/`).
- **`public.clients`** de 642-Core sigue siendo la fuente de verdad de "quién es el cliente";
  Signage no duplica esa tabla.

Por qué repo aparte y no un módulo más dentro de 642-Core: Signage necesita websockets a miles de
dispositivos, pipeline de media pesado y un player independiente — meter eso en el bundle del
admin dashboard infla su ciclo de build/deploy y su superficie de auth sin necesidad. 642-Core
puede enlazar hacia el subdominio de Signage (o embeberlo) más adelante sin acoplar el código.

## Stack

- **Frontend**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
- **Auth/DB**: Supabase (Postgres + Auth), compartido con 642-Core
- **Media storage**: Cloudflare R2 (S3-compatible, bucket privado, URLs firmadas server-side —
  ver `src/services/storage/r2.ts`). Elegido sobre Cloudinary/Supabase Storage por costo (cero
  egress) ya que el player es offline-first: descarga una vez y cachea, no hace streaming.
  Requiere CORS configurado en el bucket para que el player pueda descargar/cachear (ver abajo).
- **Metadata de media**: `sharp` (imágenes: dimensiones + thumbnail) y `ffprobe-static` (video/
  audio: duración + codec).
- **Estilo visual**: misma paleta que 642-Core (`brand-500 #ff2d2d`, misma escala de grises) para
  sentirse parte del mismo ecosistema

El documento de arquitectura original propone NestJS + tRPC + BullMQ + Redis como backend
separado. Para el MVP se optó por seguir el patrón ya probado en 642-Core (Next.js API routes +
Supabase) para reusar directamente sus helpers de auth. NestJS/BullMQ/Redis quedan como
candidatos reales para Fase 3 cuando la sincronización en tiempo real con miles de players lo
justifique.

## Estructura

```
src/
  app/
    (auth)/signin/          — login (Supabase Auth)
    (dashboard)/            — shell con sidebar, protegido por AuthGuard
      screens/              — Módulo 08: Pantallas (CRUD + pairing/link del player)
      groups/                — Módulo 09: Grupos de pantallas
      clients/               — Clientes (lectura de public.clients de 642-Core)
      media/                  — Módulo 02: Biblioteca Multimedia (upload + metadata)
      playlists/[id]/         — Módulo 06: Playlists (editor: orden, duración, transiciones)
      scheduler/              — Módulo 07: Scheduler (playlist → pantalla/grupo por horario)
      settings/               — Cuenta actual + link a pairing
    player/[deviceUuid]/     — El PLAYER: descarga/cachea/reproduce, sin AuthGuard (público
                                por device_uuid, no por sesión de usuario)
    api/
      media/upload-url|finalize|[id]|signed-urls/  — subida directa del navegador a R2 (URL
                                firmada de PUT) + finalize procesa checksum/dimensiones/
                                thumbnail/duración; evita el límite de ~4.5MB de Vercel
      player/[deviceUuid]/manifest    — resuelve schedule activo → playlist → items + signed URLs
      player/[deviceUuid]/heartbeat   — status online + métricas del dispositivo
  core/
    auth/                — getAuthContext/requireWorker/requireClientAccess (server)
                            + sessionSnapshot/useSession (client)
    module-registry/      — navegación de módulos por fase del roadmap
  lib/
    player/                — resolución de schedule (día/hora por timezone) + cache de media
                              (Cache Storage API + checksum) del lado del player
    media/probe.ts          — ffprobe (duración/codec de video/audio)
  services/
    supabase/             — clientes browser/admin
    storage/r2.ts          — cliente S3 para Cloudflare R2 (upload/delete/signed URL)
supabase/migrations/      — schema de Signage (screens, media, playlists, schedules...)
```

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # credenciales del mismo proyecto Supabase que 642-Core + R2
npm run dev
```

Sin `NEXT_PUBLIC_SUPABASE_URL` configurado, el dashboard entra en modo dev local (usuario
`Local Admin` simulado) para poder trabajar en UI sin credenciales reales.

**CORS en R2**: el player hace `fetch()` desde el navegador para descargar y cachear media, lo
cual requiere una política CORS en el bucket (Cloudflare Dashboard → R2 → bucket → Settings →
CORS Policy) permitiendo `GET`/`HEAD` desde los orígenes donde corre el dashboard/player:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://signage.642studio.com"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

## Cómo funciona el Player

`/player/<device_uuid>` es la URL que se abre en el navegador de cada pantalla física (kiosk mode).
No requiere login — se identifica por el `device_uuid` de `signage_screens` (visible/copiable desde
Pantallas → "Copiar link").

1. Pide `/api/player/<uuid>/manifest`: resuelve, en la zona horaria de la pantalla, qué horario de
   `signage_schedules` aplica ahora mismo (día + hora + prioridad); si ninguno aplica, cae a
   `signage_screens.active_playlist_id` como override manual.
2. Descarga cada archivo de la playlist, valida su SHA-256 contra `signage_media.checksum`, y lo
   guarda en Cache Storage del navegador — de ahí en adelante reproduce siempre desde caché.
3. Sigue reproduciendo aunque se pierda internet (offline-first real); heartbeat cada 30s y refresco
   de manifest cada 5 min son best-effort, fallan en silencio sin interrumpir la reproducción.
4. El dashboard de Pantallas deriva "Online" si hubo heartbeat en los últimos 90s — no depende de
   un cron externo.

**Limitaciones conocidas de este pase** (documentadas para no perderlas de vista):
- Solo reproduce `image`/`gif`/`video`; `pdf`/`html`/`audio`/`youtube`/`rss` se suben y guardan
  metadata pero el player los ignora por ahora.
- Transiciones (`fade`/`slide`/`zoom`) se guardan en el modelo pero el player hace corte directo;
  falta implementar la animación.
- No hay Service Worker de app-shell: el player necesita red la primera vez que carga esa URL en
  un dispositivo nuevo. Offline-first aplica al *contenido* (que es el requisito del spec), no al
  boot en frío de la página.
- El pairing es solo por UUID (sin token de dispositivo rotable) — suficiente para MVP, no para
  producción con pantallas expuestas físicamente.

## Estado actual (Fase 1 / MVP)

Completo y probado en vivo contra datos reales: Auth compartido, Pantallas, Grupos, Clientes
(lectura), Biblioteca Multimedia (R2 + checksum + thumbnail + duración/codec), Playlists,
Scheduler, Player offline-first, Home con métricas reales, Settings.

Pendiente fuera de Fase 1: Layouts (Módulo 04), Widgets (Módulo 05), Analytics (Módulo 14),
Proof of Play (Módulo 13), Multi-tenant portal para clientes, OTA de players nativos
(Android/webOS/Tizen — hoy el player es web/PWA).

## Deploy

Vive en Vercel, dominio `signage.642studio.com`, deploy automático desde `main` en
[642studio/Signage](https://github.com/642studio/Signage).
