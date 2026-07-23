"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import { supabase } from "@/services/supabase/client";
import type { Client, Playlist, Screen, ScreenGroup, ScreenOrientation } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";
const labelClass = "mb-1 block text-sm text-gray-600 dark:text-gray-300";

export default function ScreenFormModal({
  clients,
  groups,
  screen,
  onClose,
  onSaved,
}: {
  clients: Client[];
  groups: ScreenGroup[];
  screen: Screen | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(screen?.name ?? "");
  const [clientId, setClientId] = useState(screen?.client_id ?? clients[0]?.id ?? "");
  const [groupId, setGroupId] = useState(screen?.group_id ?? "");
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState(screen?.active_playlist_id ?? "");
  const [location, setLocation] = useState(screen?.location ?? "");
  const [width, setWidth] = useState(screen?.resolution_width?.toString() ?? "1920");
  const [height, setHeight] = useState(screen?.resolution_height?.toString() ?? "1080");
  const [orientation, setOrientation] = useState<ScreenOrientation>(screen?.orientation ?? "landscape");
  const [os, setOs] = useState(screen?.os ?? "");
  const [timezone, setTimezone] = useState(screen?.timezone ?? "America/Mexico_City");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clientGroups = groups.filter((g) => g.client_id === clientId);

  useEffect(() => {
    if (!supabase || !clientId) return;
    supabase
      .from("signage_playlists")
      .select("*")
      .eq("client_id", clientId)
      .order("name")
      .then(({ data }) => setPlaylists((data as Playlist[]) ?? []));
  }, [clientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !name.trim() || !clientId) return;

    setSaving(true);
    setError(null);

    const payload = {
      name: name.trim(),
      client_id: clientId,
      group_id: groupId || null,
      location: location.trim() || null,
      resolution_width: width ? Number(width) : null,
      resolution_height: height ? Number(height) : null,
      orientation,
      os: os.trim() || null,
      timezone,
      active_playlist_id: activePlaylistId || null,
    };

    const { error: dbError } = screen
      ? await supabase.from("signage_screens").update(payload).eq("id", screen.id)
      : await supabase.from("signage_screens").insert(payload);

    setSaving(false);

    if (dbError) {
      setError(dbError.message);
      return;
    }

    onSaved();
  };

  return (
    <Modal title={screen ? "Editar pantalla" : "Nueva pantalla"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass}>Nombre</label>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
        </div>

        <div>
          <label className={labelClass}>Cliente</label>
          <select
            className={inputClass}
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setGroupId("");
            }}
            required
          >
            <option value="" disabled>
              Selecciona un cliente
            </option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.display_name || c.legal_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>Grupo (opcional)</label>
          <select className={inputClass} value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">Sin grupo</option>
            {clientGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>Playlist activa (opcional)</label>
          <select
            className={inputClass}
            value={activePlaylistId}
            onChange={(e) => setActivePlaylistId(e.target.value)}
          >
            <option value="">Sin asignar</option>
            {playlists.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-400">
            Se reproduce cuando no hay un horario del Scheduler ni campañas activas para esta
            pantalla — es el fallback manual más simple para poner contenido a correr.
          </p>
        </div>

        <div>
          <label className={labelClass}>Ubicación</label>
          <input
            className={inputClass}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Ej. Sucursal Centro, lobby"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Ancho (px)</label>
            <input
              type="number"
              className={inputClass}
              value={width}
              onChange={(e) => setWidth(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Alto (px)</label>
            <input
              type="number"
              className={inputClass}
              value={height}
              onChange={(e) => setHeight(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Orientación</label>
            <select
              className={inputClass}
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as ScreenOrientation)}
            >
              <option value="landscape">Horizontal</option>
              <option value="portrait">Vertical</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Zona horaria</label>
            <input className={inputClass} value={timezone} onChange={(e) => setTimezone(e.target.value)} />
          </div>
        </div>

        <div>
          <label className={labelClass}>Sistema operativo (opcional)</label>
          <input
            className={inputClass}
            value={os}
            onChange={(e) => setOs(e.target.value)}
            placeholder="Android, WebOS, Windows..."
          />
        </div>

        {error && <p className="text-sm text-error-500">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
