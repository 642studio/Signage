"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { Client, ScreenStatus } from "@/lib/types";

type Stats = {
  online: number;
  offline: number;
  unregistered: number;
  playlists: number;
};

type ClientRow = {
  client: Client;
  screens: number;
  online: number;
  offline: number;
};

const EMPTY: Stats = { online: 0, offline: 0, unregistered: 0, playlists: 0 };

export default function HomePage() {
  const [stats, setStats] = useState<Stats>(EMPTY);
  const [clientRows, setClientRows] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setLoading(true);

    const [screensRes, playlistsRes, clientsRes] = await Promise.all([
      supabase.from("signage_screens").select("client_id,status"),
      supabase.from("signage_playlists").select("id", { count: "exact", head: true }),
      supabase.from("clients").select("id,legal_name,display_name,status"),
    ]);

    const screens = (screensRes.data as { client_id: string; status: ScreenStatus }[]) ?? [];
    const clients = (clientsRes.data as Client[]) ?? [];
    const clientsById = new Map(clients.map((c) => [c.id, c]));

    const counts = { ...EMPTY };
    const byClient = new Map<string, { screens: number; online: number; offline: number }>();

    for (const row of screens) {
      if (row.status === "online") counts.online += 1;
      else if (row.status === "offline" || row.status === "error") counts.offline += 1;
      else counts.unregistered += 1;

      const entry = byClient.get(row.client_id) ?? { screens: 0, online: 0, offline: 0 };
      entry.screens += 1;
      if (row.status === "online") entry.online += 1;
      else entry.offline += 1;
      byClient.set(row.client_id, entry);
    }
    counts.playlists = playlistsRes.count ?? 0;

    const rows: ClientRow[] = Array.from(byClient.entries())
      .map(([clientId, entry]) => {
        const client = clientsById.get(clientId);
        return client ? { client, ...entry } : null;
      })
      .filter((r): r is ClientRow => r !== null)
      .sort(
        (a, b) =>
          b.screens - a.screens ||
          (a.client.display_name || a.client.legal_name).localeCompare(
            b.client.display_name || b.client.legal_name,
          ),
      );

    setStats(counts);
    setClientRows(rows);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    load();
  }, [load]);

  const tiles = [
    { label: "Pantallas online", value: stats.online },
    { label: "Pantallas offline", value: stats.offline },
    { label: "Sin registrar (player no conectado)", value: stats.unregistered },
    { label: "Playlists totales", value: stats.playlists },
  ];

  return (
    <div>
      <PageHeader
        title="Home"
        description="Vista general de la plataforma en tiempo real (todas las pantallas y clientes)."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <p className="text-sm text-gray-500">{s.label}</p>
            <p className="mt-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
              {loading ? "—" : s.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800 dark:text-white/90">Clientes con pantalla</h3>
          <Link href="/clients" className="text-xs text-brand-600 hover:underline dark:text-brand-400">
            Ver todos los clientes →
          </Link>
        </div>
        <p className="mb-4 text-xs text-gray-400">
          El negocio principal de signage. Los clientes que solo pagan publicidad en pantallas de
          otros (sin pantalla propia) viven en Clientes, no aquí.
        </p>

        {!loading && clientRows.length === 0 && (
          <p className="text-sm text-gray-500">Ningún cliente tiene pantallas registradas todavía.</p>
        )}

        {clientRows.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-800">
              <tr>
                <th className="py-2">Cliente</th>
                <th className="py-2">Pantallas</th>
                <th className="py-2">Online</th>
                <th className="py-2">Offline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {clientRows.map((row) => (
                <tr key={row.client.id}>
                  <td className="py-2 font-medium text-gray-800 dark:text-white/90">
                    {row.client.display_name || row.client.legal_name}
                  </td>
                  <td className="py-2 text-gray-600 dark:text-gray-300">{row.screens}</td>
                  <td className="py-2 text-success-600 dark:text-success-400">{row.online}</td>
                  <td className="py-2 text-gray-500">{row.offline}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
