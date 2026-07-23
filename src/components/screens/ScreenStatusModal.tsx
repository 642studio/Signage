"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import type { PlayerManifest, Screen } from "@/lib/types";

const RESOLVED_VIA_LABELS: Record<PlayerManifest["resolvedVia"], string> = {
  schedule: "Horario del Scheduler",
  ads: "Campañas publicitarias",
  active_playlist: "Playlist activa (manual)",
  none: "Sin contenido asignado",
};

export default function ScreenStatusModal({ screen, onClose }: { screen: Screen; onClose: () => void }) {
  const [manifest, setManifest] = useState<PlayerManifest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/player/${screen.device_uuid}/manifest`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || `Error ${res.status}`);
        return res.json();
      })
      .then(setManifest)
      .catch((e) => setError(e instanceof Error ? e.message : "No se pudo consultar el manifest"));
  }, [screen.device_uuid]);

  return (
    <Modal title={`Qué está reproduciendo — ${screen.name}`} onClose={onClose}>
      {error && <p className="text-sm text-error-500">{error}</p>}

      {!manifest && !error && <p className="text-sm text-gray-500">Consultando manifest en vivo...</p>}

      {manifest && (
        <div className="space-y-4">
          <div className="rounded-lg bg-gray-50 p-3 text-sm dark:bg-gray-900">
            <p className="font-medium text-gray-800 dark:text-white/90">
              {RESOLVED_VIA_LABELS[manifest.resolvedVia]}
            </p>
            {manifest.playlist && (
              <p className="mt-1 text-xs text-gray-500">
                Playlist: {manifest.playlist.name} · {manifest.playlist.loop ? "loop" : "sin loop"}
                {manifest.playlist.shuffle ? " · shuffle" : ""}
              </p>
            )}
            <p className="mt-1 text-xs text-gray-400">
              Generado: {new Date(manifest.generatedAt).toLocaleString("es-MX")}
            </p>
          </div>

          {manifest.items.length === 0 ? (
            <p className="text-sm text-gray-500">
              No hay contenido reproducible ahora mismo. Asigna una Playlist activa, crea un horario en
              Scheduler, o activa una campaña.
            </p>
          ) : (
            <div className="max-h-72 space-y-1 overflow-auto">
              {manifest.items.map((item, i) => (
                <div
                  key={`${item.id}-${i}`}
                  className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-sm dark:border-gray-800"
                >
                  <span className="truncate text-gray-800 dark:text-white/90">
                    {i + 1}. {item.name}
                  </span>
                  <span className="ml-2 shrink-0 text-xs text-gray-400">
                    {item.type} · {item.durationSeconds ?? "—"}s
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <button
          onClick={onClose}
          className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          Cerrar
        </button>
      </div>
    </Modal>
  );
}
