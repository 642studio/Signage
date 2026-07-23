"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { Client } from "@/lib/types";

type Counts = { screens: number; media: number; playlists: number };

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [counts, setCounts] = useState<Record<string, Counts>>({});
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setLoading(true);

    const [clientsRes, screensRes, mediaRes, playlistsRes] = await Promise.all([
      supabase.from("clients").select("id,legal_name,display_name,status").order("legal_name"),
      supabase.from("signage_screens").select("client_id"),
      supabase.from("signage_media").select("client_id"),
      supabase.from("signage_playlists").select("client_id"),
    ]);

    setClients((clientsRes.data as Client[]) ?? []);

    const tally: Record<string, Counts> = {};
    const bump = (rows: { client_id: string }[] | null, key: keyof Counts) => {
      for (const row of rows ?? []) {
        tally[row.client_id] ??= { screens: 0, media: 0, playlists: 0 };
        tally[row.client_id][key] += 1;
      }
    };
    bump(screensRes.data, "screens");
    bump(mediaRes.data, "media");
    bump(playlistsRes.data, "playlists");
    setCounts(tally);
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
        description="public.clients de 642-Core — la fuente de verdad de clientes vive ahí, aquí solo se lee (crear/editar clientes se hace en 642-Core)."
      />

      {!isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          Supabase no está configurado en este entorno.
        </div>
      )}

      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-800">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Pantallas</th>
                <th className="px-4 py-3">Media</th>
                <th className="px-4 py-3">Playlists</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {clients.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-white/90">
                    {c.display_name || c.legal_name}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.status}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {counts[c.id]?.screens ?? 0}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{counts[c.id]?.media ?? 0}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {counts[c.id]?.playlists ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
