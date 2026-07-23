import MediaTypeBadge from "@/components/media/MediaTypeBadge";
import { formatBytes } from "@/lib/format";
import type { Media } from "@/lib/types";

export default function MediaCard({
  media,
  previewUrl,
  onDelete,
}: {
  media: Media;
  previewUrl: string | null;
  onDelete: (media: Media) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex h-32 items-center justify-center bg-gray-50 dark:bg-gray-900">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- preview firmado y temporal, no vale la pena next/image aquí
          <img src={previewUrl} alt={media.name} className="h-full w-full object-cover" />
        ) : (
          <span className="text-xs text-gray-400">Sin preview</span>
        )}
      </div>
      <div className="space-y-1 p-3">
        <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90" title={media.name}>
          {media.name}
        </p>
        <div className="flex items-center justify-between">
          <MediaTypeBadge type={media.type} />
          <span className="text-xs text-gray-500">{formatBytes(media.size_bytes)}</span>
        </div>
        {media.width && media.height && (
          <p className="text-xs text-gray-500">
            {media.width}×{media.height}
          </p>
        )}
        {(media.duration_seconds || media.codec) && (
          <p className="text-xs text-gray-500">
            {media.duration_seconds ? `${Math.round(media.duration_seconds)}s` : ""}
            {media.duration_seconds && media.codec ? " · " : ""}
            {media.codec ?? ""}
          </p>
        )}
        <p className="truncate font-mono text-[10px] text-gray-400" title={media.checksum ?? undefined}>
          {media.checksum ? media.checksum.slice(0, 16) : "—"}
        </p>
        <button
          onClick={() => onDelete(media)}
          className="mt-1 text-xs text-error-600 hover:underline dark:text-error-400"
        >
          Eliminar
        </button>
      </div>
    </div>
  );
}
