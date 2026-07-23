"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import ScheduleFormModal from "@/components/scheduler/ScheduleFormModal";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { Client, Playlist, Schedule, Screen, ScreenGroup } from "@/lib/types";

const DAY_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function formatDays(days: number[]) {
  if (days.length === 7) return "Todos los días";
  return [...days].sort().map((d) => DAY_LABELS[d]).join(", ");
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

export default function SchedulerPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [screens, setScreens] = useState<Screen[]>([]);
  const [groups, setGroups] = useState<ScreenGroup[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);

  const loadClients = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data } = await supabase.from("clients").select("id,legal_name,display_name,status").order("legal_name");
    const list = (data as Client[]) ?? [];
    setClients(list);
    setClientId((current) => current || list[0]?.id || "");
  }, []);

  const loadSchedules = useCallback(async (forClientId: string) => {
    if (!isSupabaseConfigured || !supabase || !forClientId) return;
    setLoading(true);

    const [schedulesRes, playlistsRes, screensRes, groupsRes] = await Promise.all([
      supabase
        .from("signage_schedules")
        .select("*")
        .eq("client_id", forClientId)
        .order("priority", { ascending: false }),
      supabase.from("signage_playlists").select("*").eq("client_id", forClientId),
      supabase.from("signage_screens").select("*").eq("client_id", forClientId),
      supabase.from("signage_screen_groups").select("*").eq("client_id", forClientId),
    ]);

    setSchedules((schedulesRes.data as Schedule[]) ?? []);
    setPlaylists((playlistsRes.data as Playlist[]) ?? []);
    setScreens((screensRes.data as Screen[]) ?? []);
    setGroups((groupsRes.data as ScreenGroup[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (clientId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
      loadSchedules(clientId);
    }
  }, [clientId, loadSchedules]);

  const playlistName = (id: string) => playlists.find((p) => p.id === id)?.name ?? "—";
  const targetName = (s: Schedule) =>
    s.screen_id
      ? (screens.find((sc) => sc.id === s.screen_id)?.name ?? "—")
      : `Grupo: ${groups.find((g) => g.id === s.group_id)?.name ?? "—"}`;

  const toggleEnabled = async (schedule: Schedule) => {
    if (!supabase) return;
    await supabase.from("signage_schedules").update({ enabled: !schedule.enabled }).eq("id", schedule.id);
    loadSchedules(clientId);
  };

  const handleDelete = async (schedule: Schedule) => {
    if (!supabase) return;
    if (!confirm(`¿Eliminar el horario "${schedule.name}"?`)) return;
    const { error } = await supabase.from("signage_schedules").delete().eq("id", schedule.id);
    if (error) {
      alert(error.message);
      return;
    }
    loadSchedules(clientId);
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (schedule: Schedule) => {
    setEditing(schedule);
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Scheduler"
        description="Qué playlist corre en qué pantalla o grupo, por día y horario (public.signage_schedules)."
      />

      {!isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          Supabase no está configurado en este entorno.
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <select
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          className="h-10 rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
        >
          {clients.length === 0 && <option value="">Sin clientes</option>}
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.display_name || c.legal_name}
            </option>
          ))}
        </select>

        <button
          onClick={openCreate}
          disabled={!clientId}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          + Nuevo horario
        </button>
      </div>

      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && schedules.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 dark:border-gray-700">
          Sin horarios configurados todavía.
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        {schedules.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-800">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Playlist</th>
                <th className="px-4 py-3">Aplica a</th>
                <th className="px-4 py-3">Días</th>
                <th className="px-4 py-3">Horario</th>
                <th className="px-4 py-3">Prioridad</th>
                <th className="px-4 py-3">Activo</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {schedules.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-white/90">{s.name}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{playlistName(s.playlist_id)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{targetName(s)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{formatDays(s.days_of_week)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {formatTime(s.start_time)}–{formatTime(s.end_time)}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{s.priority}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleEnabled(s)}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        s.enabled
                          ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400"
                          : "bg-gray-100 text-gray-500 dark:bg-gray-800"
                      }`}
                    >
                      {s.enabled ? "Activo" : "Pausado"}
                    </button>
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
        )}
      </div>

      {modalOpen && (
        <ScheduleFormModal
          clientId={clientId}
          schedule={editing}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            loadSchedules(clientId);
          }}
        />
      )}
    </div>
  );
}
