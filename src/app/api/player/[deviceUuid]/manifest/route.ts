import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/services/supabase/admin";
import { getSignedDownloadUrl } from "@/services/storage/r2";
import { getLocalDateString, getLocalDayAndMinutes, timeToMinutes } from "@/lib/player/schedule";
import { buildLoop, type LoopCampaign } from "@/lib/ads/loopBuilder";
import { frequencyFromSov } from "@/lib/ads/pricing";
import type { MediaType, PlayerManifest, PlayerManifestItem } from "@/lib/types";

export const runtime = "nodejs";

const PLAYABLE_TYPES: MediaType[] = ["image", "gif", "video"];
const SIGNED_URL_TTL_SECONDS = 6 * 60 * 60;

// Defaults de public.signage_screen_inventory — se usan si la pantalla nunca tuvo un
// row explícito (aún no hay UI de inventario, eso llega en una fase posterior).
const DEFAULT_INVENTORY = { operatingSecondsPerDay: 54000, houseReservePct: 0.15, baseLoopSeconds: 300 };

type ScheduleRow = {
  id: string;
  playlist_id: string;
  screen_id: string | null;
  group_id: string | null;
  days_of_week: number[];
  start_time: string;
  end_time: string;
  starts_on: string | null;
  ends_on: string | null;
  priority: number;
};

type AdCampaignRow = {
  id: string;
  media_id: string;
  spot_duration_seconds: number;
  target_frequency_seconds: number | null;
  sov_pct: number | null;
  starts_on: string | null;
  ends_on: string | null;
  signage_media: { id: string; name: string; type: MediaType; storage_path: string | null; checksum: string | null } | null;
};

async function signItems(
  entries: { itemId: string; media: { id: string; name: string; type: MediaType; storage_path: string | null; checksum: string | null }; durationSeconds: number | null; transition: string }[],
): Promise<PlayerManifestItem[]> {
  const urlCache = new Map<string, string>();

  return Promise.all(
    entries.map(async (e) => {
      const path = e.media.storage_path as string;
      let url = urlCache.get(path);
      if (!url) {
        url = await getSignedDownloadUrl(path, SIGNED_URL_TTL_SECONDS);
        urlCache.set(path, url);
      }
      return {
        id: e.itemId,
        mediaId: e.media.id,
        type: e.media.type,
        name: e.media.name,
        url,
        checksum: e.media.checksum,
        durationSeconds: e.durationSeconds,
        transition: e.transition,
      };
    }),
  );
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ deviceUuid: string }> }) {
  const { deviceUuid } = await params;
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase admin no configurado" }, { status: 500 });
  }

  const { data: screen, error: screenError } = await admin
    .from("signage_screens")
    .select("*")
    .eq("device_uuid", deviceUuid)
    .maybeSingle();

  if (screenError) {
    return NextResponse.json({ error: screenError.message }, { status: 500 });
  }
  if (!screen) {
    return NextResponse.json({ error: "Pantalla no registrada" }, { status: 404 });
  }

  const now = new Date();
  const { day, minutes } = getLocalDayAndMinutes(screen.timezone, now);
  const today = getLocalDateString(screen.timezone, now);

  const { data: schedules } = await admin
    .from("signage_schedules")
    .select("*")
    .eq("client_id", screen.client_id)
    .eq("enabled", true);

  const applicable = ((schedules as ScheduleRow[]) ?? []).filter((s) => {
    const targetsThisScreen = s.screen_id === screen.id || (s.group_id !== null && s.group_id === screen.group_id);
    if (!targetsThisScreen) return false;
    if (!s.days_of_week.includes(day)) return false;
    if (minutes < timeToMinutes(s.start_time) || minutes > timeToMinutes(s.end_time)) return false;
    if (s.starts_on && today < s.starts_on) return false;
    if (s.ends_on && today > s.ends_on) return false;
    return true;
  });
  applicable.sort((a, b) => b.priority - a.priority);
  const chosenSchedule = applicable[0];

  let resolvedVia: PlayerManifest["resolvedVia"] = "none";
  let playlist: PlayerManifest["playlist"] = null;
  let items: PlayerManifestItem[] = [];

  if (chosenSchedule) {
    resolvedVia = "schedule";
    const [playlistRes, itemsRes] = await Promise.all([
      admin.from("signage_playlists").select("*").eq("id", chosenSchedule.playlist_id).maybeSingle(),
      admin
        .from("signage_playlist_items")
        .select("*, signage_media(id,name,type,storage_path,checksum)")
        .eq("playlist_id", chosenSchedule.playlist_id)
        .order("position", { ascending: true }),
    ]);

    if (playlistRes.data) {
      playlist = {
        id: playlistRes.data.id,
        name: playlistRes.data.name,
        loop: playlistRes.data.loop,
        shuffle: playlistRes.data.shuffle,
      };
    }

    const playable = (itemsRes.data ?? []).filter(
      (r) => r.signage_media && PLAYABLE_TYPES.includes(r.signage_media.type) && r.signage_media.storage_path,
    );
    items = await signItems(
      playable.map((r) => ({
        itemId: r.id,
        media: r.signage_media!,
        durationSeconds: r.duration_seconds,
        transition: r.transition,
      })),
    );
  } else {
    const { data: campaignRows } = await admin
      .from("signage_ad_campaigns")
      .select("*, signage_media(id,name,type,storage_path,checksum)")
      .eq("screen_id", screen.id)
      .eq("status", "active");

    const activeCampaigns = ((campaignRows as AdCampaignRow[]) ?? []).filter((c) => {
      if (c.starts_on && today < c.starts_on) return false;
      if (c.ends_on && today > c.ends_on) return false;
      return Boolean(c.signage_media) && PLAYABLE_TYPES.includes(c.signage_media!.type) && Boolean(c.signage_media!.storage_path);
    });

    if (activeCampaigns.length > 0) {
      resolvedVia = "ads";

      const { data: inventoryRow } = await admin
        .from("signage_screen_inventory")
        .select("base_loop_seconds, house_reserve_pct")
        .eq("screen_id", screen.id)
        .maybeSingle();

      const inventory = {
        baseLoopSeconds: inventoryRow?.base_loop_seconds ?? DEFAULT_INVENTORY.baseLoopSeconds,
        houseReservePct: inventoryRow?.house_reserve_pct ?? DEFAULT_INVENTORY.houseReservePct,
      };

      const loopCampaigns: LoopCampaign[] = activeCampaigns.map((c) => ({
        id: c.id,
        mediaId: c.media_id,
        spotDurationSeconds: c.spot_duration_seconds,
        targetFrequencySeconds: c.target_frequency_seconds ?? frequencyFromSov(c.spot_duration_seconds, c.sov_pct ?? 1),
      }));

      const mediaById = new Map(activeCampaigns.map((c) => [c.media_id, c.signage_media!]));
      const { sequence } = buildLoop(loopCampaigns, inventory);

      // Los slots de casa (campaignId null) requieren Widgets (Módulo 05, aún no existe);
      // se dejan fuera del manifest pero ya cuentan para el espaciado del interleaving.
      const playableSlots = sequence.filter((s) => s.campaignId && s.mediaId);

      items = await signItems(
        playableSlots.map((s, i) => ({
          itemId: `${s.campaignId}-${i}`,
          media: mediaById.get(s.mediaId!)!,
          durationSeconds: s.durationSeconds,
          transition: "none",
        })),
      );
    } else if (screen.active_playlist_id) {
      resolvedVia = "active_playlist";
      const [playlistRes, itemsRes] = await Promise.all([
        admin.from("signage_playlists").select("*").eq("id", screen.active_playlist_id).maybeSingle(),
        admin
          .from("signage_playlist_items")
          .select("*, signage_media(id,name,type,storage_path,checksum)")
          .eq("playlist_id", screen.active_playlist_id)
          .order("position", { ascending: true }),
      ]);

      if (playlistRes.data) {
        playlist = {
          id: playlistRes.data.id,
          name: playlistRes.data.name,
          loop: playlistRes.data.loop,
          shuffle: playlistRes.data.shuffle,
        };
      }

      const playable = (itemsRes.data ?? []).filter(
        (r) => r.signage_media && PLAYABLE_TYPES.includes(r.signage_media.type) && r.signage_media.storage_path,
      );
      items = await signItems(
        playable.map((r) => ({
          itemId: r.id,
          media: r.signage_media!,
          durationSeconds: r.duration_seconds,
          transition: r.transition,
        })),
      );
    }
  }

  const manifest: PlayerManifest = {
    screen: { id: screen.id, name: screen.name, orientation: screen.orientation, timezone: screen.timezone },
    playlist,
    items,
    resolvedVia,
    generatedAt: now.toISOString(),
  };

  return NextResponse.json(manifest);
}
