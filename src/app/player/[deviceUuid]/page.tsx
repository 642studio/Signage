"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { resolvePlayableUrl } from "@/lib/player/mediaCache";
import type { PlayerManifest } from "@/lib/types";

const DEFAULT_IMAGE_SECONDS = 10;
const HEARTBEAT_INTERVAL_MS = 30_000;
const MANIFEST_REFRESH_INTERVAL_MS = 5 * 60_000;

function storageKey(deviceUuid: string) {
  return `veridis-signage-manifest-${deviceUuid}`;
}

export default function PlayerPage({ params }: { params: Promise<{ deviceUuid: string }> }) {
  const { deviceUuid } = use(params);

  const [manifest, setManifest] = useState<PlayerManifest | null>(null);
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [online, setOnline] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchManifest = useCallback(async () => {
    try {
      const res = await fetch(`/api/player/${deviceUuid}/manifest`, { cache: "no-store" });
      if (!res.ok) throw new Error(`manifest ${res.status}`);
      const data = (await res.json()) as PlayerManifest;
      setManifest(data);
      setOnline(true);
      localStorage.setItem(storageKey(deviceUuid), JSON.stringify(data));
    } catch {
      setOnline(false);
      const cached = localStorage.getItem(storageKey(deviceUuid));
      if (cached) {
        setManifest((prev) => prev ?? (JSON.parse(cached) as PlayerManifest));
      }
    }
  }, [deviceUuid]);

  // Carga inicial: manifest cacheado primero (arranque offline instantáneo), luego red.
  useEffect(() => {
    const cached = localStorage.getItem(storageKey(deviceUuid));
    if (cached) {
      try {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
        setManifest(JSON.parse(cached) as PlayerManifest);
      } catch {
        // ignore corrupt cache
      }
    }
    fetchManifest();
    const refresh = setInterval(fetchManifest, MANIFEST_REFRESH_INTERVAL_MS);
    return () => clearInterval(refresh);
  }, [deviceUuid, fetchManifest]);

  // Heartbeat: best-effort, falla en silencio si no hay red (esperado en offline-first).
  useEffect(() => {
    const send = () => {
      fetch(`/api/player/${deviceUuid}/heartbeat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }).catch(() => {});
    };
    send();
    const interval = setInterval(send, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [deviceUuid]);

  // Descarga y cachea todo el contenido de la playlist activa en background.
  useEffect(() => {
    if (!manifest) return;
    let cancelled = false;
    (async () => {
      for (const item of manifest.items) {
        if (cancelled) return;
        if (resolvedUrls[item.id]) continue;
        const url = await resolvePlayableUrl(item);
        if (!cancelled && url) {
          setResolvedUrls((prev) => ({ ...prev, [item.id]: url }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo re-corre cuando cambia el set de items
  }, [manifest?.items]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset de índice al cambiar de playlist, no fetch
    setIndex(0);
  }, [manifest?.playlist?.id]);

  const items = manifest?.items ?? [];
  const current = items[index];

  const advance = useCallback(() => {
    setIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
  }, [items.length]);

  // Avance automático por duración (imagen/gif). Video avanza por su evento "ended".
  useEffect(() => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (!current || current.type === "video") return;

    const seconds = current.durationSeconds ?? DEFAULT_IMAGE_SECONDS;
    advanceTimer.current = setTimeout(advance, seconds * 1000);
    return () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
  }, [current, advance]);

  if (!manifest) {
    return <PlayerShell>Cargando…</PlayerShell>;
  }

  if (items.length === 0) {
    return (
      <PlayerShell>
        <div className="text-center">
          <p className="text-lg">Sin contenido programado</p>
          <p className="mt-2 text-sm text-white/50">{manifest.screen.name}</p>
        </div>
      </PlayerShell>
    );
  }

  const url = current ? resolvedUrls[current.id] : null;

  return (
    <PlayerShell online={online}>
      {!url && <p className="text-sm text-white/60">Descargando contenido…</p>}
      {url && current?.type === "video" && (
        <video
          key={current.id}
          ref={videoRef}
          src={url}
          className="h-full w-full object-contain"
          autoPlay
          muted
          playsInline
          onEnded={advance}
        />
      )}
      {url && (current?.type === "image" || current?.type === "gif") && (
        // eslint-disable-next-line @next/next/no-img-element -- blob: URL local, next/image no aplica
        <img key={current.id} src={url} alt="" className="h-full w-full object-contain" />
      )}
    </PlayerShell>
  );
}

function PlayerShell({ children, online }: { children: React.ReactNode; online?: boolean }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black text-white">
      {children}
      {online === false && (
        <span className="absolute bottom-3 right-3 rounded-full bg-white/10 px-3 py-1 text-xs text-white/60">
          Offline — reproduciendo desde caché
        </span>
      )}
    </div>
  );
}
