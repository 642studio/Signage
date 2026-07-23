"use client";

import { supabase } from "@/services/supabase/client";
import { occupancy, sovFromFrequency, type OccupancyResult } from "@/lib/ads/pricing";
import { DEFAULT_SCREEN_INVENTORY } from "@/lib/ads/inventory";
import type { AdCampaign, ScreenInventory } from "@/lib/types";

export type ResolvedInventory = {
  baseLoopSeconds: number;
  houseReservePct: number;
  operatingSecondsPerDay: number;
};

export type ScreenOccupancyInfo = {
  inventory: ResolvedInventory;
  activeCampaigns: AdCampaign[];
  occupancy: OccupancyResult;
};

/** Ocupación actual de una pantalla: inventario (con defaults si no hay row) + campañas activas + SOV. */
export async function fetchScreenOccupancy(
  screenId: string,
  excludeCampaignId?: string,
): Promise<ScreenOccupancyInfo> {
  if (!supabase) throw new Error("Supabase no configurado");

  const [inventoryRes, campaignsRes] = await Promise.all([
    supabase.from("signage_screen_inventory").select("*").eq("screen_id", screenId).maybeSingle(),
    supabase.from("signage_ad_campaigns").select("*").eq("screen_id", screenId).eq("status", "active"),
  ]);

  const inventoryRow = inventoryRes.data as ScreenInventory | null;
  const inventory: ResolvedInventory = {
    baseLoopSeconds: inventoryRow?.base_loop_seconds ?? DEFAULT_SCREEN_INVENTORY.baseLoopSeconds,
    houseReservePct: inventoryRow?.house_reserve_pct ?? DEFAULT_SCREEN_INVENTORY.houseReservePct,
    operatingSecondsPerDay: inventoryRow?.operating_seconds_per_day ?? DEFAULT_SCREEN_INVENTORY.operatingSecondsPerDay,
  };

  const activeCampaigns = ((campaignsRes.data as AdCampaign[]) ?? []).filter((c) => c.id !== excludeCampaignId);

  const occ = occupancy(
    activeCampaigns.map((c) => ({
      sovPct: c.sov_pct ?? sovFromFrequency(c.spot_duration_seconds, c.target_frequency_seconds ?? 1),
    })),
    inventory.houseReservePct,
  );

  return { inventory, activeCampaigns, occupancy: occ };
}
