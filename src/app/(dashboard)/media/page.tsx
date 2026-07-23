"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import MediaCard from "@/components/media/MediaCard";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import { deleteMedia, fetchSignedUrls } from "@/lib/mediaClient";
import type { Client, Media } from "@/lib/types";

export default function MediaPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadClients = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data } = await supabase.from("clients").select("id,legal_name,display_name").order("legal_name");
    const list = (data as Client[]) ?? [];
    setClients(list);
    setClientId((current) => current || list[0]?.id || "");
  }, []);

  const loadMedia = useCallback(async (forClientId: string) => {
    if (!isSupabaseConfigured || !supabase || !forClientId) return;
    setLoading(true);

    const { data, error: dbError } = await supabase
      .from("signage_media")
      .select("*")
      .eq("client_id", forClientId)
      .order("created_at", { ascending: false });

    if (dbError) {
      setError(dbError.message);
      setLoading(false);
      return;
    }
    setError(null);
    const items = (data as Media[]) ?? [];
    setMedia(items);
    setLoading(false);

    const withThumb = items.filter((m): m is Media & { thumbnail_url: string } => Boolean(m.thumbnail_url));
    if (withThumb.length > 0) {
      const urls = await fetchSignedUrls(withThumb.map((m) => m.thumbnail_url));
      const byMediaId = Object.fromEntries(
        withThumb.map((m) => [m.id, urls[m.thumbnail_url]]).filter(([, url]) => url),
      ) as Record<string, string>;
      setPreviews(byMediaId);
    } else {
      setPreviews({});
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (clientId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
      loadMedia(clientId);
    }
  }, [clientId, loadMedia]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !clientId || !supabase) return;

    setUploading(true);
    setError(null);

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;

    for (const file of Array.from(files)) {
      const form = new FormData();
      form.append("file", file);
      form.append("client_id", clientId);

      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body?.error || `No se pudo subir ${file.name}`);
      }
    }

    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    loadMedia(clientId);
  };

  const handleDelete = async (item: Media) => {
    if (!confirm(`¿Eliminar "${item.name}"? Esta acción no se puede deshacer.`)) return;

    const result = await deleteMedia(item.id);
    if (!result.ok) {
      alert(result.error);
      return;
    }
    loadMedia(clientId);
  };

  return (
    <div>
      <PageHeader
        title="Biblioteca Multimedia"
        description="Imágenes, video, GIF, PDF y audio con checksum, dimensiones y thumbnail generados automáticamente al subir."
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

        <div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*,audio/*,application/pdf"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files)}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={!clientId || uploading}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {uploading ? "Subiendo..." : "+ Subir archivos"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
          {error}
        </div>
      )}

      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && media.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 dark:border-gray-700">
          Sin archivos todavía.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {media.map((m) => (
          <MediaCard key={m.id} media={m} previewUrl={previews[m.id] ?? null} onDelete={handleDelete} />
        ))}
      </div>
    </div>
  );
}
