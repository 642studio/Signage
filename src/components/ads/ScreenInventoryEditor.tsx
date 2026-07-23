"use client";

import { useState } from "react";
import { supabase } from "@/services/supabase/client";
import type { ResolvedInventory } from "@/lib/ads/occupancyClient";

const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";
const labelClass = "mb-1 block text-sm text-gray-600 dark:text-gray-300";

/**
 * Se remonta con key={screenId} desde el padre para resetear el formulario al
 * cambiar de pantalla sin necesitar un useEffect de sincronización.
 */
export default function ScreenInventoryEditor({
  screenId,
  inventory,
  onSaved,
}: {
  screenId: string;
  inventory: ResolvedInventory;
  onSaved: () => void;
}) {
  const [hoursPerDay, setHoursPerDay] = useState(inventory.operatingSecondsPerDay / 3600);
  const [houseReservePct, setHouseReservePct] = useState(inventory.houseReservePct * 100);
  const [baseLoopSeconds, setBaseLoopSeconds] = useState(inventory.baseLoopSeconds);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    const { error: dbError } = await supabase.from("signage_screen_inventory").upsert(
      {
        screen_id: screenId,
        operating_seconds_per_day: Math.round(hoursPerDay * 3600),
        house_reserve_pct: houseReservePct / 100,
        base_loop_seconds: baseLoopSeconds,
      },
      { onConflict: "screen_id" },
    );
    setSaving(false);

    if (dbError) {
      setError(dbError.message);
      return;
    }
    setEditing(false);
    onSaved();
  };

  if (!editing) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-800 dark:text-white/90">Inventario de la pantalla</h3>
          <button
            onClick={() => setEditing(true)}
            className="text-sm text-brand-600 hover:underline dark:text-brand-400"
          >
            Editar
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-gray-500">Operación</p>
            <p className="font-medium text-gray-800 dark:text-white/90">{hoursPerDay}h/día</p>
          </div>
          <div>
            <p className="text-gray-500">Reserva de casa</p>
            <p className="font-medium text-gray-800 dark:text-white/90">{houseReservePct}%</p>
          </div>
          <div>
            <p className="text-gray-500">Loop base</p>
            <p className="font-medium text-gray-800 dark:text-white/90">{baseLoopSeconds}s</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">Editar inventario</h3>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Horas de operación / día</label>
          <input
            type="number"
            min={1}
            max={24}
            value={hoursPerDay}
            onChange={(e) => setHoursPerDay(Number(e.target.value))}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Reserva de casa (%)</label>
          <input
            type="number"
            min={0}
            max={50}
            value={houseReservePct}
            onChange={(e) => setHouseReservePct(Number(e.target.value))}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Loop base (s)</label>
          <input
            type="number"
            min={30}
            value={baseLoopSeconds}
            onChange={(e) => setBaseLoopSeconds(Number(e.target.value))}
            className={inputClass}
          />
        </div>
      </div>

      {error && <p className="mt-2 text-sm text-error-500">{error}</p>}

      <div className="mt-4 flex justify-end gap-2">
        <button
          onClick={() => setEditing(false)}
          className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          Cancelar
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {saving ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </div>
  );
}
