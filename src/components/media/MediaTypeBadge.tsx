import type { MediaType } from "@/lib/types";

const labels: Record<MediaType, string> = {
  image: "Imagen",
  video: "Video",
  gif: "GIF",
  pdf: "PDF",
  audio: "Audio",
  html: "HTML",
  youtube: "YouTube",
  rss: "RSS",
  other: "Otro",
};

export default function MediaTypeBadge({ type }: { type: MediaType }) {
  return (
    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
      {labels[type]}
    </span>
  );
}
