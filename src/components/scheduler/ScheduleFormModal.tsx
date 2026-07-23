"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import { supabase } from "@/services/supabase/client";
import type { Playlist, Schedule, Screen, ScreenGroup } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";
const labelClass = "mb-1 block text-sm text-gray-600 dark:text-gray-300";

const DAYS = [
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mié" },
  { value: 4, label: "Jue" },
  { value: 5, label: "Vie" },
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" },
];

function toTimeInput(value: string) {
  return value.slice(0, 5);
}

export default function ScheduleFormModal({
  clientId,
  schedule,
  onClose,
  onSaved,
}: {
  clientId: string;
  schedule: Schedule | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [screens, setScreens] = useState<Screen[]>([]);
  const [groups, setGroups] = useState<ScreenGroup[]>([]);

  const [name, setName] = useState(schedule?.name ?? "");
  const [playlistId, setPlaylistId] = useState(schedule?.playlist_id ?? "");
  const [targetType, setTargetType] = useState<"screen" | "group">(schedule?.group_id ? "group" : "screen");
  const [screenId, setScreenId] = useState(schedule?.screen_id ?? "");
  const [groupId, setGroupId] = useState(schedule?.group_id ?? "");
  const [days, setDays] = useState<number[]>(schedule?.days_of_week ?? [0, 1, 2, 3, 4, 5, 6]);
  const [startTime, setStartTime] = useState(schedule ? toTimeInput(schedule.start_time) : "08:00");
  const [endTime, setEndTime] = useState(schedule ? toTimeInput(schedule.end_time) : "22:00");
  const [priority, setPriority] = useState(schedule?.priority ?? 0);
  const [enabled, setEnabled] = useState(schedule?.enabled ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase || !clientId) return;
    Promise.all([
      supabase.from("signage_playlists").select("*").eq("client_id", clientId).order("name"),
      supabase.from("signage_screens").select("*").eq("client_id", clientId).order("name"),
      supabase.from("signage_screen_groups").select("*").eq("client_id", clientId).order("name"),
    ]).then(([playlistsRes, screensRes, groupsRes]) => {
      setPlaylists((playlistsRes.data as Playlist[]) ?? []);
      setScreens((screensRes.data as Screen[]) ?? []);
      setGroups((groupsRes.data as ScreenGroup[]) ?? []);
      setPlaylistId((current) => current || (playlistsRes.data as Playlist[])?.[0]?.id || "");
    });
  }, [clientId]);

  const toggleDay = (value: number) => {
    setDays((prev) => (prev.includes(value) ? prev.filter((d) => d !== value) : [...prev, value].sort()));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !name.trim() || !playlistId || days.length === 0) return;
    if (targetType === "screen" && !screenId) return;
    if (targetType === "group" && !groupId) return;

    setSaving(true);
    const payload = {
      client_id: clientId,
      name: name.trim(),
      playlist_id: playlistId,
      screen_id: targetType === "screen" ? screenId : null,
      group_id: targetType === "group" ? groupId : null,
      days_of_week: days,
      start_time: `${startTime}:00`,
      end_time: `${endTime}:00`,
      priority,
      enabled,
    };

    const { error: dbError } = schedule
      ? await supabase.from("signage_schedules").update(payload).eq("id", schedule.id)
      : await supabase.from("signage_schedules").insert(payload);
    setSaving(false);

    if (dbError) {
      setError(dbError.message);
      return;
    }
    onSaved();
  };

  return (
    <Modal title={schedule ? "Editar horario" : "Nuevo horario"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass}>Nombre</label>
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Menú desayuno"
            required
          />
        </div>

        <div>
          <label className={labelClass}>Playlist</label>
          <select className={inputClass} value={playlistId} onChange={(e) => setPlaylistId(e.target.value)} required>
            <option value="" disabled>
              Selecciona una playlist
            </option>
            {playlists.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {playlists.length === 0 && (
            <p className="mt-1 text-xs text-warning-700">Este cliente no tiene playlists todavía.</p>
          )}
        </div>

        <div>
          <label className={labelClass}>Aplica a</label>
          <div className="mb-2 flex gap-4">
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <input
                type="radio"
                checked={targetType === "screen"}
                onChange={() => setTargetType("screen")}
              />
              Una pantalla
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <input
                type="radio"
                checked={targetType === "group"}
                onChange={() => setTargetType("group")}
              />
              Un grupo
            </label>
          </div>

          {targetType === "screen" ? (
            <select className={inputClass} value={screenId} onChange={(e) => setScreenId(e.target.value)} required>
              <option value="" disabled>
                Selecciona una pantalla
              </option>
              {screens.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : (
            <select className={inputClass} value={groupId} onChange={(e) => setGroupId(e.target.value)} required>
              <option value="" disabled>
                Selecciona un grupo
              </option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label className={labelClass}>Días</label>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => toggleDay(d.value)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  days.includes(d.value)
                    ? "border-brand-300 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                    : "border-gray-200 text-gray-500 dark:border-gray-700"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Hora inicio</label>
            <input
              type="time"
              className={inputClass}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={labelClass}>Hora fin</label>
            <input
              type="time"
              className={inputClass}
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Prioridad</label>
            <input
              type="number"
              className={inputClass}
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
              Activo
            </label>
          </div>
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
            disabled={saving || playlists.length === 0}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
