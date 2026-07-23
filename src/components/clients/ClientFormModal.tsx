"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import { supabase } from "@/services/supabase/client";

const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";
const labelClass = "mb-1 block text-sm text-gray-600 dark:text-gray-300";

export default function ClientFormModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [legalName, setLegalName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !legalName.trim()) return;

    setSaving(true);
    setError(null);

    const { error: dbError } = await supabase.from("clients").insert({
      legal_name: legalName.trim(),
      display_name: displayName.trim() || null,
      owner_name: ownerName.trim() || null,
      owner_email: ownerEmail.trim() || null,
      status: "active",
    });

    setSaving(false);

    if (dbError) {
      setError(dbError.message);
      return;
    }
    onSaved();
  };

  return (
    <Modal title="Nuevo cliente" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass}>Razón social / nombre legal</label>
          <input className={inputClass} value={legalName} onChange={(e) => setLegalName(e.target.value)} required />
        </div>

        <div>
          <label className={labelClass}>Nombre comercial (opcional)</label>
          <input
            className={inputClass}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Como se muestra en el dashboard, si es distinto"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Contacto (opcional)</label>
            <input className={inputClass} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Email de contacto (opcional)</label>
            <input
              type="email"
              className={inputClass}
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
            />
          </div>
        </div>

        <p className="text-xs text-gray-400">
          Este cliente queda compartido con 642-Core (misma tabla <code>public.clients</code>). Después de crearlo
          puedes registrarle pantallas o venderle publicidad en pantallas de otros clientes.
        </p>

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
            {saving ? "Guardando..." : "Crear"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
