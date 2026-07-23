"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/ui/Modal";
import { supabase } from "@/services/supabase/client";
import { fetchScreenOccupancy, type ScreenOccupancyInfo } from "@/lib/ads/occupancyClient";
import { frequencyFromSov, quote, sovFromFrequency } from "@/lib/ads/pricing";
import type { AdCampaign, AdCampaignStatus, AdPlan, Media, Screen } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";
const labelClass = "mb-1 block text-sm text-gray-600 dark:text-gray-300";
const STATUSES: AdCampaignStatus[] = ["draft", "active", "paused", "ended"];

export default function CampaignFormModal({
  clientId,
  campaign,
  onClose,
  onSaved,
}: {
  clientId: string;
  campaign: AdCampaign | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [screens, setScreens] = useState<Screen[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [plans, setPlans] = useState<AdPlan[]>([]);
  const [occInfo, setOccInfo] = useState<ScreenOccupancyInfo | null>(null);

  const [screenId, setScreenId] = useState(campaign?.screen_id ?? "");
  const [mediaId, setMediaId] = useState(campaign?.media_id ?? "");
  const [planId, setPlanId] = useState(campaign?.plan_id ?? "");
  const [customSov, setCustomSov] = useState(Boolean(campaign?.sov_pct && !campaign?.plan_id));
  const [sovInputPct, setSovInputPct] = useState((campaign?.sov_pct ?? 0.1) * 100);
  const [spotSeconds, setSpotSeconds] = useState(campaign?.spot_duration_seconds ?? 10);
  const [exclusive, setExclusive] = useState(campaign?.is_category_exclusive ?? false);
  const [category, setCategory] = useState(campaign?.category ?? "");
  const [startsOn, setStartsOn] = useState(campaign?.starts_on ?? "");
  const [endsOn, setEndsOn] = useState(campaign?.ends_on ?? "");
  const [status, setStatus] = useState<AdCampaignStatus>(campaign?.status ?? "draft");
  const [priceOverride, setPriceOverride] = useState<number | null>(campaign?.price_mxn ?? null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase || !clientId) return;
    Promise.all([
      supabase.from("signage_screens").select("*").eq("client_id", clientId).order("name"),
      supabase.from("signage_media").select("*").eq("client_id", clientId).order("name"),
      supabase.from("signage_ad_plans").select("*").eq("active", true).order("sort_order"),
    ]).then(([screensRes, mediaRes, plansRes]) => {
      setScreens((screensRes.data as Screen[]) ?? []);
      setMedia((mediaRes.data as Media[]) ?? []);
      const planList = (plansRes.data as AdPlan[]) ?? [];
      setPlans(planList);
      setPlanId((current) => current || planList[0]?.id || "");
      setScreenId((current) => current || (screensRes.data as Screen[])?.[0]?.id || "");
    });
  }, [clientId]);

  useEffect(() => {
    if (!screenId) return;
    fetchScreenOccupancy(screenId, campaign?.id).then(setOccInfo);
  }, [screenId, campaign?.id]);

  const plan = plans.find((p) => p.id === planId) ?? null;

  const frequencySeconds = useMemo(() => {
    if (customSov) return frequencyFromSov(spotSeconds, sovInputPct / 100);
    return plan?.target_frequency_seconds ?? campaign?.target_frequency_seconds ?? 0;
  }, [customSov, sovInputPct, spotSeconds, plan, campaign]);

  const sovPct = frequencySeconds > 0 ? sovFromFrequency(spotSeconds, frequencySeconds) : 0;

  const suggestedPrice = plan ? quote({ planBasePrice: plan.base_price_mxn, spotSeconds, exclusive }) : 0;
  const price = priceOverride ?? suggestedPrice;

  const willConsumeInventory = status === "active";
  const wouldFit = !occInfo || !willConsumeInventory ? true : occInfo.occupancy.availableSov >= sovPct;

  const exclusivityConflict = useMemo(() => {
    if (!occInfo || !willConsumeInventory || !category.trim()) return null;
    const conflict = occInfo.activeCampaigns.find(
      (c) => c.category === category.trim() && (c.is_category_exclusive || exclusive),
    );
    return conflict ?? null;
  }, [occInfo, willConsumeInventory, category, exclusive]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !screenId || !mediaId) return;

    if (willConsumeInventory && !wouldFit) {
      setError("Pantalla sin inventario disponible (SOLD OUT). Reduce el SOV, elige otra pantalla o pausa otra campaña.");
      return;
    }
    if (exclusivityConflict) {
      setError(
        `Conflicto de exclusividad de giro "${category}" con otra campaña activa en esta pantalla. Solo puede haber una.`,
      );
      return;
    }

    setSaving(true);
    const slotsPerLoop = occInfo
      ? Math.max(1, Math.round(occInfo.inventory.baseLoopSeconds / frequencySeconds))
      : null;

    const payload = {
      screen_id: screenId,
      client_id: clientId,
      media_id: mediaId,
      plan_id: customSov ? null : planId || null,
      spot_duration_seconds: spotSeconds,
      target_frequency_seconds: Math.round(frequencySeconds),
      sov_pct: sovPct,
      slots_per_loop: slotsPerLoop,
      category: category.trim() || null,
      is_category_exclusive: exclusive,
      price_mxn: price,
      status,
      starts_on: startsOn || null,
      ends_on: endsOn || null,
    };

    const { error: dbError } = campaign
      ? await supabase.from("signage_ad_campaigns").update(payload).eq("id", campaign.id)
      : await supabase.from("signage_ad_campaigns").insert(payload);
    setSaving(false);

    if (dbError) {
      setError(dbError.message);
      return;
    }
    onSaved();
  };

  return (
    <Modal title={campaign ? "Editar campaña" : "Nueva campaña"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-auto pr-1">
        <div>
          <label className={labelClass}>Pantalla</label>
          <select value={screenId} onChange={(e) => setScreenId(e.target.value)} className={inputClass} required>
            <option value="" disabled>
              Selecciona una pantalla
            </option>
            {screens.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>Spot (media)</label>
          <select value={mediaId} onChange={(e) => setMediaId(e.target.value)} className={inputClass} required>
            <option value="" disabled>
              Selecciona un archivo
            </option>
            {media.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.type})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>Plan</label>
          <select
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className={inputClass}
            disabled={customSov}
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — ~cada {p.target_frequency_seconds}s — ${p.base_price_mxn}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <input type="checkbox" checked={customSov} onChange={(e) => setCustomSov(e.target.checked)} />
          Personalizar por SOV en vez del plan
        </label>

        {customSov && (
          <div>
            <label className={labelClass}>SOV objetivo (%)</label>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={sovInputPct}
              onChange={(e) => setSovInputPct(Number(e.target.value))}
              className={inputClass}
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Duración del spot (s)</label>
            <input
              type="number"
              min={1}
              value={spotSeconds}
              onChange={(e) => setSpotSeconds(Number(e.target.value))}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Categoría / giro</label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={inputClass}
              placeholder="banco, farmacia..."
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <input type="checkbox" checked={exclusive} onChange={(e) => setExclusive(e.target.checked)} />
          Exclusividad de giro (+50%, bloquea otras campañas de la misma categoría)
        </label>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Inicia (opcional)</label>
            <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Termina (opcional)</label>
            <input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Estado</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as AdCampaignStatus)} className={inputClass}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Precio (MXN/mes)</label>
            <input
              type="number"
              value={Math.round(price)}
              onChange={(e) => setPriceOverride(Number(e.target.value))}
              className={inputClass}
            />
          </div>
        </div>

        <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500 dark:bg-gray-900">
          Frecuencia: ~cada {Math.round(frequencySeconds) || "—"}s · SOV: {(sovPct * 100).toFixed(2)}%
          {occInfo && willConsumeInventory && (
            <>
              {" "}
              · Disponible en la pantalla: {(occInfo.occupancy.availableSov * 100).toFixed(2)}%
            </>
          )}
        </div>

        {willConsumeInventory && !wouldFit && (
          <p className="text-sm text-error-500">
            Esta pantalla no tiene inventario disponible para este SOV (SOLD OUT).
          </p>
        )}
        {exclusivityConflict && (
          <p className="text-sm text-error-500">
            Ya hay una campaña activa exclusiva o en conflicto con la categoría &quot;{category}&quot; en esta pantalla.
          </p>
        )}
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
