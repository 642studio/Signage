import type { PlayerManifestItem } from "@/lib/types";

const CACHE_NAME = "veridis-signage-media-v1";

async function sha256Hex(buffer: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function cacheKey(mediaId: string) {
  return `/veridis-media-cache/${mediaId}`;
}

/**
 * Descarga y valida por checksum si hace falta, cachea en Cache Storage (persiste offline),
 * y devuelve un blob: URL utilizable directamente en <img>/<video>.
 * Si no hay red y el item no está cacheado, devuelve null.
 */
export async function resolvePlayableUrl(item: PlayerManifestItem): Promise<string | null> {
  if (typeof window === "undefined" || !("caches" in window)) return item.url;

  const cache = await caches.open(CACHE_NAME);
  const key = cacheKey(item.mediaId);
  let cached = await cache.match(key);

  if (!cached) {
    try {
      const res = await fetch(item.url);
      if (!res.ok) throw new Error(`download failed: ${res.status}`);
      const buffer = await res.arrayBuffer();

      if (item.checksum) {
        const hash = await sha256Hex(buffer);
        if (hash !== item.checksum) throw new Error("checksum mismatch");
      }

      const contentType = res.headers.get("content-type") ?? "application/octet-stream";
      await cache.put(key, new Response(buffer, { headers: { "Content-Type": contentType } }));
      cached = await cache.match(key);
    } catch {
      return null;
    }
  }

  if (!cached) return null;
  const blob = await cached.blob();
  return URL.createObjectURL(blob);
}

export async function isMediaCached(mediaId: string): Promise<boolean> {
  if (typeof window === "undefined" || !("caches" in window)) return false;
  const cache = await caches.open(CACHE_NAME);
  return Boolean(await cache.match(cacheKey(mediaId)));
}
