"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { ScreenStatus } from "@/lib/types";

type Stats = {
  online: number;
  offline: number;
  unregistered: number;
  playlists: number;
};

const EMPTY: Stats = { online: 0, offline: 0, unregistered: 0, playlists: 0 };

export default function HomePage() {
  const [stats, setStats] = useState<Stats>(EMPTY);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setLoading(true);

    const [screensRes, playlistsRes] = await Promise.all([
      supabase.from("signage_screens").select("status"),
      supabase.from("signage_playlists").select("id", { count: "exact", head: true }),
    ]);

    const counts = { ...EMPTY };
    for (const row of (screensRes.data as { status: ScreenStatus }[]) ?? []) {
      if (row.status === "online") counts.online += 1;
      else if (row.status === "offline" || row.status === "error") counts.offline += 1;
      else counts.unregistered += 1;
    }
    counts.playlists = playlistsRes.count ?? 0;

    setStats(counts);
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
    </div>
  );
}
