"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import ClientFormModal from "@/components/clients/ClientFormModal";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { Client } from "@/lib/types";

type Counts = { screens: number; media: number; playlists: number; campaigns: number };

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [counts, setCounts] = useState<Record<string, Counts>>({});
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setLoading(true);

    const [clientsRes, screensRes, mediaRes, playlistsRes, campaignsRes] = await Promise.all([
      supabase.from("clients").select("id,legal_name,display_name,status").order("legal_name"),
      supabase.from("signage_screens").select("client_id"),
      supabase.from("signage_media").select("client_id"),
      supabase.from("signage_playlists").select("client_id"),
      supabase.from("signage_ad_campaigns").select("client_id").eq("status", "active"),
    ]);

    const tally: Record<string, Counts> = {};
    const bump = (rows: { client_id: string }[] | null, key: keyof Counts) => {
      for (const row of rows ?? []) {
        tally[row.client_id] ??= { screens: 0, media: 0, playlists: 0, campaigns: 0 };
        tally[row.client_id][key] += 1;
      }
    };
    bump(screensRes.data, "screens");
    bump(mediaRes.data, "media");
    bump(playlistsRes.data, "playlists");
    bump(campaignsRes.data, "campaigns");
    setCounts(tally);

    const list = (clientsRes.data as Client[]) ?? [];
    list.sort((a, b) => {
      const aHasScreen = (tally[a.id]?.screens ?? 0) > 0;
      const bHasScreen = (tally[b.id]?.screens ?? 0) > 0;
      if (aHasScreen !== bHasScreen) return aHasScreen ? -1 : 1;
      return (a.display_name || a.legal_name).localeCompare(b.display_name || b.legal_name);
    });
    setClients(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Clientes"
        description="public.clients, compartido con 642-Core. Con pantalla = negocio principal de signage; sin pantalla = anunciante que paga publicidad en pantallas de otros."
      />

      {!isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          Supabase no está configurado en este entorno.
        </div>
      )}

      <div className="mb-4 flex justify-end">
        <button
          onClick={() => setModalOpen(true)}
          disabled={!isSupabaseConfigured}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          + Nuevo cliente
        </button>
      </div>

      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-800">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Pantallas</th>
                <th className="px-4 py-3">Media</th>
                <th className="px-4 py-3">Playlists</th>
                <th className="px-4 py-3">Campañas activas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {clients.map((c) => {
                const clientCounts = counts[c.id];
                const hasScreen = (clientCounts?.screens ?? 0) > 0;
                const hasCampaigns = (clientCounts?.campaigns ?? 0) > 0;
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium text-gray-800 dark:text-white/90">
                      {c.display_name || c.legal_name}
                    </td>
                    <td className="px-4 py-3">
                      {hasScreen ? (
                        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                          Con pantalla
                        </span>
                      ) : hasCampaigns ? (
                        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                          Anunciante
                        </span>
                      ) : (
                        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-400 dark:bg-gray-800 dark:text-gray-500">
                          Sin actividad
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.status}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{clientCounts?.screens ?? 0}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{clientCounts?.media ?? 0}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{clientCounts?.playlists ?? 0}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{clientCounts?.campaigns ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <ClientFormModal
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            load();
          }}
        />
      )}
    </div>
  );
}
