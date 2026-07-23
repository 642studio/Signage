"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/screens/StatusBadge";
import ScreenFormModal from "@/components/screens/ScreenFormModal";
import ScreenStatusModal from "@/components/screens/ScreenStatusModal";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { Client, Playlist, Screen, ScreenGroup, ScreenStatus } from "@/lib/types";

const ONLINE_GRACE_MS = 90_000; // último heartbeat visto hace < 90s = online, sin necesitar un cron

function formatHeartbeat(value: string | null) {
  if (!value) return "Nunca";
  return new Date(value).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
}

/** El status guardado solo se pone 'online' en cada heartbeat; si dejó de llegar, se muestra offline aquí. */
function deriveStatus(screen: Screen): ScreenStatus {
  if (screen.status === "unregistered") return "unregistered";
  if (screen.last_heartbeat_at && Date.now() - new Date(screen.last_heartbeat_at).getTime() < ONLINE_GRACE_MS) {
    return "online";
  }
  return screen.status === "error" ? "error" : "offline";
}

function playerUrl(deviceUuid: string) {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/player/${deviceUuid}`;
}

export default function ScreensPage() {
  const [screens, setScreens] = useState<Screen[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [groups, setGroups] = useState<ScreenGroup[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Screen | null>(null);
  const [viewingStatus, setViewingStatus] = useState<Screen | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;

    const [screensRes, clientsRes, groupsRes, playlistsRes] = await Promise.all([
      supabase.from("signage_screens").select("*").order("created_at", { ascending: false }),
      supabase.from("clients").select("id,legal_name,display_name").order("legal_name"),
      supabase.from("signage_screen_groups").select("id,client_id,name").order("name"),
      supabase.from("signage_playlists").select("*"),
    ]);

    if (screensRes.error) {
      setError(screensRes.error.message);
    } else {
      setError(null);
      setScreens((screensRes.data as Screen[]) ?? []);
    }
    setClients((clientsRes.data as Client[]) ?? []);
    setGroups((groupsRes.data as ScreenGroup[]) ?? []);
    setPlaylists((playlistsRes.data as Playlist[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    // Fetch-on-mount: load() resuelve tras un await antes de tocar el DOM;
    // react-hooks/set-state-in-effect no distingue eso y siempre marca este patrón.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const clientName = (clientId: string) => {
    const c = clients.find((c) => c.id === clientId);
    return c ? c.display_name || c.legal_name : "—";
  };

  const groupName = (groupId: string | null) => {
    if (!groupId) return "—";
    return groups.find((g) => g.id === groupId)?.name ?? "—";
  };

  const playlistName = (playlistId: string | null) => {
    if (!playlistId) return "Sin asignar";
    return playlists.find((p) => p.id === playlistId)?.name ?? "—";
  };

  const handleDelete = async (screen: Screen) => {
    if (!supabase) return;
    if (!confirm(`¿Eliminar la pantalla "${screen.name}"? Esta acción no se puede deshacer.`)) return;
    const { error: dbError } = await supabase.from("signage_screens").delete().eq("id", screen.id);
    if (dbError) {
      alert(dbError.message);
      return;
    }
    load();
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (screen: Screen) => {
    setEditing(screen);
    setModalOpen(true);
  };

  const copyPlayerUrl = async (screen: Screen) => {
    await navigator.clipboard.writeText(playerUrl(screen.device_uuid));
    alert("Link del player copiado");
  };

  return (
    <div>
      <PageHeader
        title="Pantallas"
        description="Inventario de pantallas registradas (public.signage_screens): nombre, UUID, ubicación, resolución, estado y último heartbeat."
      />

      {!isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          Supabase no está configurado en este entorno.
        </div>
      )}

      <div className="mb-4 flex justify-end">
        <button
          onClick={openCreate}
          disabled={!isSupabaseConfigured || clients.length === 0}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          + Nueva pantalla
        </button>
      </div>

      {isSupabaseConfigured && !loading && clients.length === 0 && (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          No hay clientes en public.clients todavía. Crea un cliente en 642-Core antes de registrar pantallas.
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-800">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Grupo</th>
              <th className="px-4 py-3">Ubicación</th>
              <th className="px-4 py-3">Resolución</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Último heartbeat</th>
              <th className="px-4 py-3">Contenido</th>
              <th className="px-4 py-3">Player</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {loading && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-gray-500">
                  Cargando...
                </td>
              </tr>
            )}

            {!loading && screens.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-gray-500">
                  Aún no hay pantallas registradas.
                </td>
              </tr>
            )}

            {screens.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-medium text-gray-800 dark:text-white/90">{s.name}</td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{clientName(s.client_id)}</td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{groupName(s.group_id)}</td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{s.location || "—"}</td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                  {s.resolution_width && s.resolution_height
                    ? `${s.resolution_width}×${s.resolution_height}`
                    : "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={deriveStatus(s)} />
                </td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                  {formatHeartbeat(s.last_heartbeat_at)}
                </td>
                <td className="px-4 py-3">
                  <p className="text-gray-600 dark:text-gray-300">{playlistName(s.active_playlist_id)}</p>
                  <button
                    onClick={() => setViewingStatus(s)}
                    className="text-xs text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Ver ahora
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1">
                    <button
                      onClick={() => copyPlayerUrl(s)}
                      title={s.device_uuid}
                      className="text-xs text-brand-600 hover:underline dark:text-brand-400"
                    >
                      Copiar link
                    </button>
                    <a
                      href={playerUrl(s.device_uuid)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-brand-600 hover:underline dark:text-brand-400"
                    >
                      Abrir
                    </a>
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => openEdit(s)}
                    className="mr-3 text-sm text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => handleDelete(s)}
                    className="text-sm text-error-600 hover:underline dark:text-error-400"
                  >
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <ScreenFormModal
          clients={clients}
          groups={groups}
          screen={editing}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            load();
          }}
        />
      )}

      {viewingStatus && <ScreenStatusModal screen={viewingStatus} onClose={() => setViewingStatus(null)} />}
    </div>
  );
}
