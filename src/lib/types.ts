export type Client = {
  id: string;
  legal_name: string;
  display_name: string | null;
  status: string;
};

export type ScreenGroup = {
  id: string;
  client_id: string;
  name: string;
  description: string | null;
};

export type ScreenOrientation = "landscape" | "portrait";
export type ScreenStatus = "unregistered" | "online" | "offline" | "error";

export type Screen = {
  id: string;
  client_id: string;
  group_id: string | null;
  name: string;
  device_uuid: string;
  location: string | null;
  resolution_width: number | null;
  resolution_height: number | null;
  orientation: ScreenOrientation;
  os: string | null;
  timezone: string;
  status: ScreenStatus;
  last_heartbeat_at: string | null;
  active_playlist_id: string | null;
  created_at: string;
};

export type MediaType = "image" | "video" | "gif" | "pdf" | "audio" | "html" | "youtube" | "rss" | "other";

export type Media = {
  id: string;
  client_id: string;
  folder_id: string | null;
  type: MediaType;
  name: string;
  storage_path: string | null;
  external_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
  codec: string | null;
  size_bytes: number | null;
  checksum: string | null;
  created_at: string;
};

export type Playlist = {
  id: string;
  client_id: string;
  name: string;
  loop: boolean;
  shuffle: boolean;
  created_at: string;
};

export type PlaylistItem = {
  id: string;
  playlist_id: string;
  media_id: string;
  position: number;
  duration_seconds: number | null;
  transition: string;
  weight: number;
  signage_media: Pick<Media, "id" | "name" | "type" | "thumbnail_url"> | null;
};

export type PlayerManifestItem = {
  id: string;
  mediaId: string;
  type: MediaType;
  name: string;
  url: string;
  checksum: string | null;
  durationSeconds: number | null;
  transition: string;
};

export type PlayerManifest = {
  screen: { id: string; name: string; orientation: ScreenOrientation; timezone: string };
  playlist: { id: string; name: string; loop: boolean; shuffle: boolean } | null;
  items: PlayerManifestItem[];
  resolvedVia: "schedule" | "ads" | "active_playlist" | "none";
  generatedAt: string;
};

export type Schedule = {
  id: string;
  client_id: string;
  name: string;
  playlist_id: string;
  screen_id: string | null;
  group_id: string | null;
  days_of_week: number[];
  start_time: string;
  end_time: string;
  starts_on: string | null;
  ends_on: string | null;
  timezone: string;
  priority: number;
  enabled: boolean;
  created_at: string;
};

export type AdPlan = {
  id: string;
  name: string;
  target_frequency_seconds: number;
  base_price_mxn: number;
  sort_order: number;
  active: boolean;
};

export type ScreenInventory = {
  screen_id: string;
  operating_seconds_per_day: number;
  house_reserve_pct: number;
  base_loop_seconds: number;
};

export type AdCampaignStatus = "draft" | "active" | "paused" | "ended";

export type AdCampaign = {
  id: string;
  screen_id: string;
  client_id: string;
  media_id: string;
  plan_id: string | null;
  spot_duration_seconds: number;
  target_frequency_seconds: number | null;
  sov_pct: number | null;
  slots_per_loop: number | null;
  category: string | null;
  is_category_exclusive: boolean;
  price_mxn: number;
  status: AdCampaignStatus;
  starts_on: string | null;
  ends_on: string | null;
  created_at: string;
};
