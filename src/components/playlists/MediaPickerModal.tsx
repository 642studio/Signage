"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import MediaTypeBadge from "@/components/media/MediaTypeBadge";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { Media } from "@/lib/types";

export default function MediaPickerModal({
  clientId,
  onClose,
  onPick,
}: {
  clientId: string;
  onClose: () => void;
  onPick: (media: Media) => void;
}) {
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase
      .from("signage_media")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setMedia((data as Media[]) ?? []);
        setLoading(false);
      });
  }, [clientId]);

  return (
    <Modal title="Agregar media" onClose={onClose}>
      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && media.length === 0 && (
        <p className="text-sm text-gray-500">
          Este cliente no tiene archivos en la Biblioteca Multimedia todavía.
        </p>
      )}

      <div className="max-h-96 space-y-2 overflow-auto">
        {media.map((m) => (
          <button
            key={m.id}
            onClick={() => onPick(m)}
            className="flex w-full items-center justify-between rounded-lg border border-gray-200 px-3 py-2 text-left text-sm hover:border-brand-300 hover:bg-brand-50 dark:border-gray-800 dark:hover:bg-brand-500/10"
          >
            <span className="truncate text-gray-800 dark:text-white/90">{m.name}</span>
            <MediaTypeBadge type={m.type} />
          </button>
        ))}
      </div>
    </Modal>
  );
}
