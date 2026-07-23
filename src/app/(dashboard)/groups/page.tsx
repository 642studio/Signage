"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import GroupFormModal from "@/components/groups/GroupFormModal";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { Client, ScreenGroup } from "@/lib/types";

export default function GroupsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [groups, setGroups] = useState<ScreenGroup[]>([]);
  const [screenCounts, setScreenCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScreenGroup | null>(null);

  const loadClients = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data } = await supabase.from("clients").select("id,legal_name,display_name").order("legal_name");
    const list = (data as Client[]) ?? [];
    setClients(list);
    setClientId((current) => current || list[0]?.id || "");
  }, []);

  const loadGroups = useCallback(async (forClientId: string) => {
    if (!isSupabaseConfigured || !supabase || !forClientId) return;
    setLoading(true);

    const [groupsRes, screensRes] = await Promise.all([
      supabase.from("signage_screen_groups").select("*").eq("client_id", forClientId).order("name"),
      supabase.from("signage_screens").select("group_id").eq("client_id", forClientId),
    ]);

    setGroups((groupsRes.data as ScreenGroup[]) ?? []);
    const counts: Record<string, number> = {};
    for (const row of (screensRes.data as { group_id: string | null }[]) ?? []) {
      if (row.group_id) counts[row.group_id] = (counts[row.group_id] ?? 0) + 1;
    }
    setScreenCounts(counts);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (clientId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
      loadGroups(clientId);
    }
  }, [clientId, loadGroups]);

  const handleDelete = async (group: ScreenGroup) => {
    if (!supabase) return;
    const count = screenCounts[group.id] ?? 0;
    const warning =
      count > 0
        ? `"${group.name}" tiene ${count} pantalla(s) asignada(s), que quedarán sin grupo. ¿Eliminar de todas formas?`
        : `¿Eliminar el grupo "${group.name}"?`;
    if (!confirm(warning)) return;

    const { error } = await supabase.from("signage_screen_groups").delete().eq("id", group.id);
    if (error) {
      alert(error.message);
      return;
    }
    loadGroups(clientId);
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (group: ScreenGroup) => {
    setEditing(group);
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Grupos"
        description="Agrupar pantallas por tipo de negocio, ciudad o cadena (public.signage_screen_groups)."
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
          + Nuevo grupo
        </button>
      </div>

      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && groups.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 dark:border-gray-700">
          Sin grupos todavía.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => (
          <div
            key={g.id}
            className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium text-gray-800 dark:text-white/90">{g.name}</p>
                {g.description && <p className="mt-1 text-sm text-gray-500">{g.description}</p>}
              </div>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                {screenCounts[g.id] ?? 0} pantalla(s)
              </span>
            </div>
            <div className="mt-3 flex justify-end gap-3">
              <button
                onClick={() => openEdit(g)}
                className="text-xs text-brand-600 hover:underline dark:text-brand-400"
              >
                Editar
              </button>
              <button
                onClick={() => handleDelete(g)}
                className="text-xs text-error-600 hover:underline dark:text-error-400"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <GroupFormModal
          clientId={clientId}
          group={editing}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            loadGroups(clientId);
          }}
        />
      )}
    </div>
  );
}
