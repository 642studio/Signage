"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import MediaTypeBadge from "@/components/media/MediaTypeBadge";
import MediaPickerModal from "@/components/playlists/MediaPickerModal";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import { fetchSignedUrls } from "@/lib/mediaClient";
import type { Media, Playlist, PlaylistItem } from "@/lib/types";

const TRANSITIONS = ["none", "fade", "slide", "zoom"];

export default function PlaylistDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setLoading(true);

    const [playlistRes, itemsRes] = await Promise.all([
      supabase.from("signage_playlists").select("*").eq("id", id).single(),
      supabase
        .from("signage_playlist_items")
        .select("*, signage_media(id,name,type,thumbnail_url)")
        .eq("playlist_id", id)
        .order("position", { ascending: true }),
    ]);

    if (playlistRes.error) {
      setError(playlistRes.error.message);
      setLoading(false);
      return;
    }

    setError(null);
    setPlaylist(playlistRes.data as Playlist);
    const list = (itemsRes.data as PlaylistItem[]) ?? [];
    setItems(list);
    setLoading(false);

    const withThumb = list.filter((it) => it.signage_media?.thumbnail_url);
    if (withThumb.length > 0) {
      const paths = withThumb.map((it) => it.signage_media!.thumbnail_url as string);
      const urls = await fetchSignedUrls(paths);
      const byItemId = Object.fromEntries(
        withThumb
          .map((it) => [it.id, urls[it.signage_media!.thumbnail_url as string]])
          .filter(([, url]) => url),
      ) as Record<string, string>;
      setPreviews(byItemId);
    } else {
      setPreviews({});
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    load();
  }, [load]);

  const updatePlaylist = async (patch: Partial<Pick<Playlist, "name" | "loop" | "shuffle">>) => {
    if (!supabase || !playlist) return;
    setPlaylist({ ...playlist, ...patch });
    await supabase.from("signage_playlists").update(patch).eq("id", playlist.id);
  };

  const addMedia = async (media: Media) => {
    if (!supabase || !playlist) return;
    setPickerOpen(false);
    const nextPosition = items.length > 0 ? Math.max(...items.map((i) => i.position)) + 1 : 0;
    const { error: dbError } = await supabase.from("signage_playlist_items").insert({
      playlist_id: playlist.id,
      media_id: media.id,
      position: nextPosition,
      duration_seconds: media.type === "image" || media.type === "gif" ? 10 : media.duration_seconds,
      transition: "none",
      weight: 1,
    });
    if (dbError) {
      alert(dbError.message);
      return;
    }
    load();
  };

  const removeItem = async (item: PlaylistItem) => {
    if (!supabase) return;
    if (!confirm(`¿Quitar "${item.signage_media?.name}" de la playlist?`)) return;
    await supabase.from("signage_playlist_items").delete().eq("id", item.id);
    load();
  };

  const move = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (!supabase || targetIndex < 0 || targetIndex >= items.length) return;

    const a = items[index];
    const b = items[targetIndex];

    const reordered = [...items];
    reordered[index] = b;
    reordered[targetIndex] = a;
    setItems(reordered);

    await Promise.all([
      supabase.from("signage_playlist_items").update({ position: b.position }).eq("id", a.id),
      supabase.from("signage_playlist_items").update({ position: a.position }).eq("id", b.id),
    ]);
  };

  const updateItem = async (itemId: string, patch: Partial<Pick<PlaylistItem, "duration_seconds" | "transition">>) => {
    if (!supabase) return;
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
    await supabase.from("signage_playlist_items").update(patch).eq("id", itemId);
  };

  if (error) {
    return (
      <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
        {error}
      </div>
    );
  }

  if (loading || !playlist) {
    return <p className="text-sm text-gray-500">Cargando...</p>;
  }

  return (
    <div>
      <Link href="/playlists" className="mb-4 inline-block text-sm text-gray-500 hover:underline">
        ← Playlists
      </Link>

      <PageHeader title={playlist.name} description="Contenido, orden, duración y transiciones." />

      <div className="mb-6 flex flex-wrap items-center gap-6">
        <input
          value={playlist.name}
          onChange={(e) => updatePlaylist({ name: e.target.value })}
          className="h-10 rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
        />
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <input type="checkbox" checked={playlist.loop} onChange={(e) => updatePlaylist({ loop: e.target.checked })} />
          Loop
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <input
            type="checkbox"
            checked={playlist.shuffle}
            onChange={(e) => updatePlaylist({ shuffle: e.target.checked })}
          />
          Shuffle
        </label>
        <button
          onClick={() => setPickerOpen(true)}
          className="ml-auto rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
        >
          + Agregar media
        </button>
      </div>

      {items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 dark:border-gray-700">
          Sin contenido todavía.
        </div>
      )}

      <div className="space-y-2">
        {items.map((item, index) => (
          <div
            key={item.id}
            className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-50 dark:bg-gray-900">
              {previews[item.id] ? (
                // eslint-disable-next-line @next/next/no-img-element -- preview firmado y temporal
                <img src={previews[item.id]} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-[10px] text-gray-400">Sin preview</span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                {item.signage_media?.name ?? "(media eliminada)"}
              </p>
              {item.signage_media && <MediaTypeBadge type={item.signage_media.type} />}
            </div>

            <div>
              <label className="mr-1 text-xs text-gray-500">Duración (s)</label>
              <input
                type="number"
                value={item.duration_seconds ?? ""}
                onChange={(e) => updateItem(item.id, { duration_seconds: Number(e.target.value) })}
                className="h-9 w-20 rounded-lg border border-gray-300 px-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>

            <div>
              <select
                value={item.transition}
                onChange={(e) => updateItem(item.id, { transition: e.target.value })}
                className="h-9 rounded-lg border border-gray-300 px-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              >
                {TRANSITIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col">
              <button
                onClick={() => move(index, -1)}
                disabled={index === 0}
                className="text-gray-400 hover:text-gray-700 disabled:opacity-30 dark:hover:text-gray-200"
                aria-label="Subir"
              >
                ▲
              </button>
              <button
                onClick={() => move(index, 1)}
                disabled={index === items.length - 1}
                className="text-gray-400 hover:text-gray-700 disabled:opacity-30 dark:hover:text-gray-200"
                aria-label="Bajar"
              >
                ▼
              </button>
            </div>

            <button
              onClick={() => removeItem(item)}
              className="text-sm text-error-600 hover:underline dark:text-error-400"
            >
              Quitar
            </button>
          </div>
        ))}
      </div>

      {pickerOpen && (
        <MediaPickerModal clientId={playlist.client_id} onClose={() => setPickerOpen(false)} onPick={addMedia} />
      )}
    </div>
  );
}
