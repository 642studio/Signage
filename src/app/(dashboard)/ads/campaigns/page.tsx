"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import CampaignFormModal from "@/components/ads/CampaignFormModal";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import type { AdCampaign, Client, Media, Screen } from "@/lib/types";

const inputClass =
  "h-10 rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900";

const STATUS_STYLES: Record<string, string> = {
  active: "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400",
  draft: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
  paused: "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-400",
  ended: "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400",
};

function formatMxn(value: number) {
  return value.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
}

export default function AdsCampaignsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [screens, setScreens] = useState<Screen[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [campaigns, setCampaigns] = useState<AdCampaign[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdCampaign | null>(null);

  const loadClients = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data } = await supabase.from("clients").select("id,legal_name,display_name,status").order("legal_name");
    const list = (data as Client[]) ?? [];
    setClients(list);
    setClientId((current) => current || list[0]?.id || "");
  }, []);

  const loadCampaigns = useCallback(async (forClientId: string) => {
    if (!isSupabaseConfigured || !supabase || !forClientId) return;
    setLoading(true);
    const [campaignsRes, screensRes, mediaRes] = await Promise.all([
      supabase
        .from("signage_ad_campaigns")
        .select("*")
        .eq("client_id", forClientId)
        .order("created_at", { ascending: false }),
      supabase.from("signage_screens").select("*").eq("client_id", forClientId),
      supabase.from("signage_media").select("*").eq("client_id", forClientId),
    ]);
    setCampaigns((campaignsRes.data as AdCampaign[]) ?? []);
    setScreens((screensRes.data as Screen[]) ?? []);
    setMedia((mediaRes.data as Media[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (clientId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ver nota en screens/page.tsx
      loadCampaigns(clientId);
    }
  }, [clientId, loadCampaigns]);

  const screenName = (id: string) => screens.find((s) => s.id === id)?.name ?? "—";
  const mediaName = (id: string) => media.find((m) => m.id === id)?.name ?? "—";

  const handleDelete = async (campaign: AdCampaign) => {
    if (!supabase) return;
    if (!confirm(`¿Eliminar la campaña "${mediaName(campaign.media_id)}"?`)) return;
    const { error } = await supabase.from("signage_ad_campaigns").delete().eq("id", campaign.id);
    if (error) {
      alert(error.message);
      return;
    }
    loadCampaigns(clientId);
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (campaign: AdCampaign) => {
    setEditing(campaign);
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Campañas"
        description="Anunciantes vendidos por pantalla — frecuencia/SOV, exclusividad de giro y precio."
      />

      {!isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          Supabase no está configurado en este entorno.
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={inputClass}>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.display_name || c.legal_name}
            </option>
          ))}
        </select>

        <button
          onClick={openCreate}
          disabled={!clientId}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          + Nueva campaña
        </button>
      </div>

      {loading && <p className="text-sm text-gray-500">Cargando...</p>}

      {!loading && campaigns.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 dark:border-gray-700">
          Sin campañas todavía.
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        {campaigns.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-800">
              <tr>
                <th className="px-4 py-3">Spot</th>
                <th className="px-4 py-3">Pantalla</th>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3">Frecuencia</th>
                <th className="px-4 py-3">SOV</th>
                <th className="px-4 py-3">Precio</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-white/90">{mediaName(c.media_id)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{screenName(c.screen_id)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {c.category || "—"}
                    {c.is_category_exclusive && (
                      <span className="ml-1 rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                        exclusivo
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {c.target_frequency_seconds ? `~cada ${c.target_frequency_seconds}s` : "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {c.sov_pct ? `${(c.sov_pct * 100).toFixed(2)}%` : "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{formatMxn(c.price_mxn)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[c.status]}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => openEdit(c)}
                      className="mr-3 text-sm text-brand-600 hover:underline dark:text-brand-400"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => handleDelete(c)}
                      className="text-sm text-error-600 hover:underline dark:text-error-400"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <CampaignFormModal
          clientId={clientId}
          campaign={editing}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            loadCampaigns(clientId);
          }}
        />
      )}
    </div>
  );
}
