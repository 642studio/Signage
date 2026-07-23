import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/services/supabase/admin";
import { getSignedDownloadUrl } from "@/services/storage/r2";
import { getLocalDateString, getLocalDayAndMinutes, timeToMinutes } from "@/lib/player/schedule";
import type { MediaType, PlayerManifest, PlayerManifestItem } from "@/lib/types";

export const runtime = "nodejs";

const PLAYABLE_TYPES: MediaType[] = ["image", "gif", "video"];
const SIGNED_URL_TTL_SECONDS = 6 * 60 * 60;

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

  const { data: schedules } = await admin
    .from("signage_schedules")
    .select("*")
    .eq("client_id", screen.client_id)
    .eq("enabled", true);

  const now = new Date();
  const { day, minutes } = getLocalDayAndMinutes(screen.timezone, now);
  const today = getLocalDateString(screen.timezone, now);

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

  const playlistId = chosenSchedule?.playlist_id ?? screen.active_playlist_id ?? null;
  const resolvedVia: PlayerManifest["resolvedVia"] = chosenSchedule
    ? "schedule"
    : screen.active_playlist_id
      ? "active_playlist"
      : "none";

  let playlist: PlayerManifest["playlist"] = null;
  let items: PlayerManifestItem[] = [];

  if (playlistId) {
    const [playlistRes, itemsRes] = await Promise.all([
      admin.from("signage_playlists").select("*").eq("id", playlistId).maybeSingle(),
      admin
        .from("signage_playlist_items")
        .select("*, signage_media(id,name,type,storage_path,checksum)")
        .eq("playlist_id", playlistId)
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

    const rows = itemsRes.data ?? [];
    const playable = rows.filter(
      (r) => r.signage_media && PLAYABLE_TYPES.includes(r.signage_media.type) && r.signage_media.storage_path,
    );

    items = await Promise.all(
      playable.map(async (r) => {
        const media = r.signage_media!;
        const url = await getSignedDownloadUrl(media.storage_path as string, SIGNED_URL_TTL_SECONDS);
        return {
          id: r.id,
          mediaId: media.id,
          type: media.type,
          name: media.name,
          url,
          checksum: media.checksum,
          durationSeconds: r.duration_seconds,
          transition: r.transition,
        };
      }),
    );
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
