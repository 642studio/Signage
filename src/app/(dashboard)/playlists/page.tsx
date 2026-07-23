"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import PlaylistFormModal from "@/components/playlists/PlaylistFormModal";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { Client, Playlist } from "@/lib/types";

export default function PlaylistsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [modalOpen, setModalOpen] = useState(false);

  const loadClients = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data } = await supabase.from("clients").select("id,legal_name,display_name").order("legal_name");
    const list = (data as Client[]) ?? [];
    setClients(list);
    setClientId((current) => current || list[0]?.id || "");
  }, []);

  const loadPlaylists = useCallback(async (forClientId: string) => {
    if (!isSupabaseConfigured || !supabase || !forClientId) return;
    setLoading(true);
    const { data } = await supabase
      .from("signage_playlists")
      .select("*")
      .eq("client_id", forClientId)
      .order("created_at", { ascending: false });
    setPlaylists((data as Playlist[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (clientId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
      loadPlaylists(clientId);
    }
  }, [clientId, loadPlaylists]);

  const handleDelete = async (playlist: Playlist) => {
    if (!supabase) return;
    if (!confirm(`¿Eliminar la playlist "${playlist.name}"?`)) return;
    const { error } = await supabase.from("signage_playlists").delete().eq("id", playlist.id);
    if (error) {
      alert(error.message);
      return;
    }
    loadPlaylists(clientId);
  };

  return (
    <div>
      <PageHeader
        title="Playlists"
        description="Listas de reproducción con orden, duración, peso y transiciones (public.signage_playlists / signage_playlist_items)."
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
          onClick={() => setModalOpen(true)}
          disabled={!clientId}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          + Nueva playlist
        </button>
      </div>

      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && playlists.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 dark:border-gray-700">
          Sin playlists todavía.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {playlists.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <Link href={`/playlists/${p.id}`} className="font-medium text-gray-800 hover:underline dark:text-white/90">
              {p.name}
            </Link>
            <div className="mt-2 flex gap-2 text-xs text-gray-500">
              {p.loop && <span className="rounded-full bg-gray-100 px-2 py-0.5 dark:bg-gray-800">Loop</span>}
              {p.shuffle && <span className="rounded-full bg-gray-100 px-2 py-0.5 dark:bg-gray-800">Shuffle</span>}
            </div>
            <div className="mt-3 flex justify-end">
              <button
                onClick={() => handleDelete(p)}
                className="text-xs text-error-600 hover:underline dark:text-error-400"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <PlaylistFormModal
          clientId={clientId}
          onClose={() => setModalOpen(false)}
          onCreated={() => {
            setModalOpen(false);
            loadPlaylists(clientId);
          }}
        />
      )}
    </div>
  );
}
