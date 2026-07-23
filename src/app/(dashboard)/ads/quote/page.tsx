"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import { fetchScreenOccupancy, type ScreenOccupancyInfo } from "@/lib/ads/occupancyClient";
import { frequencyFromSov, playsPerDay, quote, sovFromFrequency } from "@/lib/ads/pricing";
import type { AdPlan, Client, Screen } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";
const labelClass = "mb-1 block text-sm text-gray-600 dark:text-gray-300";

function formatPct(value: number) {
  return `${(value * 100).toFixed(2)}%`;
}

function formatMxn(value: number) {
  return value.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
}

export default function AdsQuotePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [screens, setScreens] = useState<Screen[]>([]);
  const [screenId, setScreenId] = useState("");
  const [plans, setPlans] = useState<AdPlan[]>([]);
  const [planId, setPlanId] = useState("");

  const [customSov, setCustomSov] = useState(false);
  const [sovInputPct, setSovInputPct] = useState(10);
  const [spotSeconds, setSpotSeconds] = useState(10);
  const [exclusive, setExclusive] = useState(false);

  const [occInfo, setOccInfo] = useState<ScreenOccupancyInfo | null>(null);
  const [loadingOcc, setLoadingOcc] = useState(false);

  const loadClients = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data } = await supabase.from("clients").select("id,legal_name,display_name,status").order("legal_name");
    const list = (data as Client[]) ?? [];
    setClients(list);
    setClientId((current) => current || list[0]?.id || "");
  }, []);

  const loadScreensAndPlans = useCallback(async (forClientId: string) => {
    if (!isSupabaseConfigured || !supabase || !forClientId) return;
    const [screensRes, plansRes] = await Promise.all([
      supabase.from("signage_screens").select("*").eq("client_id", forClientId).order("name"),
      supabase.from("signage_ad_plans").select("*").eq("active", true).order("sort_order"),
    ]);
    const screenList = (screensRes.data as Screen[]) ?? [];
    setScreens(screenList);
    setScreenId((current) => current || screenList[0]?.id || "");

    const planList = (plansRes.data as AdPlan[]) ?? [];
    setPlans(planList);
    setPlanId((current) => current || planList[0]?.id || "");
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (clientId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
      loadScreensAndPlans(clientId);
    }
  }, [clientId, loadScreensAndPlans]);

  useEffect(() => {
    if (!screenId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    setLoadingOcc(true);
    fetchScreenOccupancy(screenId)
      .then(setOccInfo)
      .finally(() => setLoadingOcc(false));
  }, [screenId]);

  const plan = plans.find((p) => p.id === planId) ?? null;

  const frequencySeconds = useMemo(() => {
    if (customSov) return frequencyFromSov(spotSeconds, sovInputPct / 100);
    return plan?.target_frequency_seconds ?? 0;
  }, [customSov, sovInputPct, spotSeconds, plan]);

  const sovPct = useMemo(() => {
    if (frequencySeconds <= 0) return 0;
    return sovFromFrequency(spotSeconds, frequencySeconds);
  }, [spotSeconds, frequencySeconds]);

  const price = useMemo(() => {
    if (!plan) return 0;
    return quote({ planBasePrice: plan.base_price_mxn, spotSeconds, exclusive });
  }, [plan, spotSeconds, exclusive]);

  const operatingSecondsPerDay = occInfo?.inventory.operatingSecondsPerDay ?? 54000;
  const dailyPlays = frequencySeconds > 0 ? playsPerDay(frequencySeconds, operatingSecondsPerDay) : 0;
  const monthlyPlays = dailyPlays * 30;

  const wouldFit = occInfo ? occInfo.occupancy.availableSov >= sovPct : null;

  return (
    <div>
      <PageHeader
        title="Cotizador"
        description="Simulador en vivo: frecuencia, plays y precio para una campaña en una pantalla específica."
      />

      {!isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          Supabase no está configurado en este entorno.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <div>
            <label className={labelClass}>Cliente</label>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={inputClass}>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.display_name || c.legal_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Pantalla</label>
            <select value={screenId} onChange={(e) => setScreenId(e.target.value)} className={inputClass}>
              {screens.length === 0 && <option value="">Sin pantallas</option>}
              {screens.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Plan</label>
            <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={inputClass}>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — ~cada {p.target_frequency_seconds}s — {formatMxn(p.base_price_mxn)}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            <input type="checkbox" checked={customSov} onChange={(e) => setCustomSov(e.target.checked)} />
            Personalizar por SOV en vez de usar la frecuencia del plan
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
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                <input type="checkbox" checked={exclusive} onChange={(e) => setExclusive(e.target.checked)} />
                Exclusividad de giro (+50%)
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <h3 className="font-semibold text-gray-800 dark:text-white/90">Resultado</h3>

          <div className="grid grid-cols-2 gap-4">
            <Stat label="Frecuencia" value={frequencySeconds > 0 ? `~cada ${Math.round(frequencySeconds)}s` : "—"} />
            <Stat label="SOV consumido" value={formatPct(sovPct)} />
            <Stat label="Plays / día" value={Math.round(dailyPlays).toLocaleString("es-MX")} />
            <Stat label="Plays / mes" value={Math.round(monthlyPlays).toLocaleString("es-MX")} />
          </div>

          <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-900">
            <p className="text-sm text-gray-500">Precio estimado</p>
            <p className="text-2xl font-semibold text-gray-800 dark:text-white/90">{formatMxn(price)}</p>
            <p className="text-xs text-gray-400">+IVA / mes</p>
          </div>

          {loadingOcc && <p className="text-sm text-gray-500">Calculando ocupación de la pantalla...</p>}

          {!loadingOcc && occInfo && (
            <div
              className={`rounded-xl border p-4 text-sm ${
                wouldFit
                  ? "border-success-200 bg-success-50 text-success-800"
                  : "border-error-200 bg-error-50 text-error-800"
              }`}
            >
              <p className="font-medium">
                {wouldFit ? "Cabe en el inventario disponible" : "No cabe — excede el inventario disponible (SOLD OUT)"}
              </p>
              <p className="mt-1 text-xs">
                Vendido: {formatPct(occInfo.occupancy.soldSov)} · Vendible: {formatPct(occInfo.occupancy.sellableSov)}{" "}
                · Disponible: {formatPct(occInfo.occupancy.availableSov)}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-lg font-semibold text-gray-800 dark:text-white/90">{value}</p>
    </div>
  );
}
