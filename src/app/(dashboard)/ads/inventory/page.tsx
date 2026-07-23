"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import ScreenInventoryEditor from "@/components/ads/ScreenInventoryEditor";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import { fetchScreenOccupancy, type ScreenOccupancyInfo } from "@/lib/ads/occupancyClient";
import { frequencyFromSov } from "@/lib/ads/pricing";
import { buildLoop, type LoopCampaign } from "@/lib/ads/loopBuilder";
import type { AdCampaign, Client, Media, Screen } from "@/lib/types";

const inputClass =
  "h-10 rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";

const PALETTE = ["#ff2d2d", "#0ba5ec", "#12b76a", "#f79009", "#7a5af8", "#ee46bc", "#36bffa", "#fdb022"];
const HOUSE_COLOR = "#98a2b3";
const AVAILABLE_COLOR = "#e4e7ec";

function formatPct(value: number) {
  return `${(value * 100).toFixed(2)}%`;
}

function formatMxn(value: number) {
  return value.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
}

export default function AdsInventoryPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [screens, setScreens] = useState<Screen[]>([]);
  const [screenId, setScreenId] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const [occInfo, setOccInfo] = useState<ScreenOccupancyInfo | null>(null);
  const [loading, setLoading] = useState(false);

  const loadClients = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data } = await supabase.from("clients").select("id,legal_name,display_name,status").order("legal_name");
    const list = (data as Client[]) ?? [];
    setClients(list);
    setClientId((current) => current || list[0]?.id || "");
  }, []);

  const loadScreensAndMedia = useCallback(async (forClientId: string) => {
    if (!isSupabaseConfigured || !supabase || !forClientId) return;
    const [screensRes, mediaRes] = await Promise.all([
      supabase.from("signage_screens").select("*").eq("client_id", forClientId).order("name"),
      supabase.from("signage_media").select("*").eq("client_id", forClientId),
    ]);
    const screenList = (screensRes.data as Screen[]) ?? [];
    setScreens(screenList);
    setScreenId((current) => current || screenList[0]?.id || "");
    setMedia((mediaRes.data as Media[]) ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (clientId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
      loadScreensAndMedia(clientId);
    }
  }, [clientId, loadScreensAndMedia]);

  const reloadOccupancy = useCallback(() => {
    if (!screenId) return;
    setLoading(true);
    fetchScreenOccupancy(screenId)
      .then(setOccInfo)
      .finally(() => setLoading(false));
  }, [screenId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    reloadOccupancy();
  }, [reloadOccupancy]);

  const mediaName = (id: string) => media.find((m) => m.id === id)?.name ?? "—";

  const campaignColor = useMemo(() => {
    const map = new Map<string, string>();
    (occInfo?.activeCampaigns ?? []).forEach((c, i) => map.set(c.id, PALETTE[i % PALETTE.length]));
    return map;
  }, [occInfo]);

  const loop = useMemo(() => {
    if (!occInfo || occInfo.activeCampaigns.length === 0) return null;
    const loopCampaigns: LoopCampaign[] = occInfo.activeCampaigns.map((c: AdCampaign) => ({
      id: c.id,
      mediaId: c.media_id,
      spotDurationSeconds: c.spot_duration_seconds,
      targetFrequencySeconds: c.target_frequency_seconds ?? frequencyFromSov(c.spot_duration_seconds, c.sov_pct ?? 1),
    }));
    try {
      return buildLoop(loopCampaigns, {
        baseLoopSeconds: occInfo.inventory.baseLoopSeconds,
        houseReservePct: occInfo.inventory.houseReservePct,
      });
    } catch {
      return null;
    }
  }, [occInfo]);

  const currentRevenue = (occInfo?.activeCampaigns ?? []).reduce((sum, c) => sum + c.price_mxn, 0);
  const revenueCeiling =
    occInfo && occInfo.occupancy.soldSov > 0
      ? (currentRevenue / occInfo.occupancy.soldSov) * occInfo.occupancy.sellableSov
      : null;

  return (
    <div>
      <PageHeader
        title="Ocupación"
        description="SOV vendido vs disponible por pantalla, anunciantes en el loop e ingreso mensual."
      />

      {!isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          Supabase no está configurado en este entorno.
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-3">
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={inputClass}>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.display_name || c.legal_name}
            </option>
          ))}
        </select>
        <select value={screenId} onChange={(e) => setScreenId(e.target.value)} className={inputClass}>
          {screens.length === 0 && <option value="">Sin pantallas</option>}
          {screens.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && occInfo && (
        <div className="space-y-6">
          <ScreenInventoryEditor
            key={screenId}
            screenId={screenId}
            inventory={occInfo.inventory}
            onSaved={reloadOccupancy}
          />

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
            <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">SOV de la pantalla</h3>
            <div className="flex h-6 w-full overflow-hidden rounded-full">
              <div
                style={{ width: `${occInfo.inventory.houseReservePct * 100}%`, backgroundColor: HOUSE_COLOR }}
                title="Reserva de casa"
              />
              {occInfo.activeCampaigns.map((c) => (
                <div
                  key={c.id}
                  style={{ width: formatPct(c.sov_pct ?? 0), backgroundColor: campaignColor.get(c.id) }}
                  title={`${mediaName(c.media_id)} — ${formatPct(c.sov_pct ?? 0)}`}
                />
              ))}
              <div
                style={{ width: formatPct(Math.max(0, occInfo.occupancy.availableSov)), backgroundColor: AVAILABLE_COLOR }}
                title="Disponible"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-500">
              <span>
                <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: HOUSE_COLOR }} />
                Casa ({formatPct(occInfo.inventory.houseReservePct)})
              </span>
              {occInfo.activeCampaigns.map((c) => (
                <span key={c.id}>
                  <span
                    className="mr-1 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: campaignColor.get(c.id) }}
                  />
                  {mediaName(c.media_id)} ({formatPct(c.sov_pct ?? 0)})
                </span>
              ))}
              <span>
                <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: AVAILABLE_COLOR }} />
                Disponible ({formatPct(Math.max(0, occInfo.occupancy.availableSov))})
              </span>
            </div>
            {occInfo.occupancy.isSoldOut && (
              <p className="mt-3 text-sm font-medium text-error-600 dark:text-error-400">
                Pantalla SOLD OUT — sin inventario disponible.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
              <p className="text-sm text-gray-500">Ingreso mensual actual</p>
              <p className="mt-1 text-2xl font-semibold text-gray-800 dark:text-white/90">{formatMxn(currentRevenue)}</p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
              <p className="text-sm text-gray-500">Techo estimado (100% vendido)</p>
              <p className="mt-1 text-2xl font-semibold text-gray-800 dark:text-white/90">
                {revenueCeiling !== null ? formatMxn(revenueCeiling) : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
              <p className="text-sm text-gray-500">Anunciantes activos</p>
              <p className="mt-1 text-2xl font-semibold text-gray-800 dark:text-white/90">
                {occInfo.activeCampaigns.length}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
            <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">Anunciantes en el loop</h3>
            {occInfo.activeCampaigns.length === 0 ? (
              <p className="text-sm text-gray-500">Sin campañas activas en esta pantalla.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-800">
                  <tr>
                    <th className="py-2">Spot</th>
                    <th className="py-2">Frecuencia real</th>
                    <th className="py-2">SOV</th>
                    <th className="py-2">Precio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {occInfo.activeCampaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 font-medium text-gray-800 dark:text-white/90">{mediaName(c.media_id)}</td>
                      <td className="py-2 text-gray-600 dark:text-gray-300">
                        {c.target_frequency_seconds ? `~cada ${c.target_frequency_seconds}s` : "—"}
                      </td>
                      <td className="py-2 text-gray-600 dark:text-gray-300">{formatPct(c.sov_pct ?? 0)}</td>
                      <td className="py-2 text-gray-600 dark:text-gray-300">{formatMxn(c.price_mxn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
            <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">Preview del loop generado</h3>
            {!loop || loop.sequence.length === 0 ? (
              <p className="text-sm text-gray-500">Sin loop que mostrar (no hay campañas activas).</p>
            ) : (
              <>
                <div className="flex h-10 w-full gap-0.5 overflow-hidden rounded-lg">
                  {loop.sequence.map((slot, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-center text-[9px] font-medium text-white"
                      style={{
                        flex: slot.durationSeconds,
                        backgroundColor: slot.campaignId ? campaignColor.get(slot.campaignId) : HOUSE_COLOR,
                        minWidth: 4,
                      }}
                      title={slot.campaignId ? mediaName(occInfo.activeCampaigns.find((c) => c.id === slot.campaignId)?.media_id ?? "") : "Casa"}
                    />
                  ))}
                </div>
                <p className="mt-2 text-xs text-gray-400">
                  {loop.sequence.length} slots · {loop.sequence.reduce((s, x) => s + x.durationSeconds, 0)}s de loop
                  (base objetivo: {occInfo.inventory.baseLoopSeconds}s)
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
