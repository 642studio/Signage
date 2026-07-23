"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import { supabase } from "@/services/supabase/client";
import type { ScreenGroup } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";
const labelClass = "mb-1 block text-sm text-gray-600 dark:text-gray-300";

export default function GroupFormModal({
  clientId,
  group,
  onClose,
  onSaved,
}: {
  clientId: string;
  group: ScreenGroup | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !name.trim() || !clientId) return;

    setSaving(true);
    const payload = { name: name.trim(), description: description.trim() || null };
    const { error: dbError } = group
      ? await supabase.from("signage_screen_groups").update(payload).eq("id", group.id)
      : await supabase.from("signage_screen_groups").insert({ ...payload, client_id: clientId });
    setSaving(false);

    if (dbError) {
      setError(dbError.message);
      return;
    }
    onSaved();
  };

  return (
    <Modal title={group ? "Editar grupo" : "Nuevo grupo"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass}>Nombre</label>
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Restaurantes, Hoteles, Sucursales Norte"
            required
          />
        </div>

        <div>
          <label className={labelClass}>Descripción (opcional)</label>
          <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        {error && <p className="text-sm text-error-500">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
