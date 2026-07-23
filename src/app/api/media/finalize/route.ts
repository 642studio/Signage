import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { requireWorker } from "@/core/auth/api-context";
import { getSupabaseAdminClient } from "@/services/supabase/admin";
import { downloadObject, uploadObject } from "@/services/storage/r2";
import { probeMedia } from "@/lib/media/probe";
import type { MediaType } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const THUMBNAIL_WIDTH = 480;

function resolveMediaType(mime: string): MediaType {
  if (mime === "image/gif") return "gif";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "application/pdf") return "pdf";
  if (mime === "text/html") return "html";
  return "other";
}

function extensionOf(name: string) {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx) : "";
}

/**
 * El navegador ya subió el archivo directo a R2 (ver /api/media/upload-url) — este paso
 * solo baja ese objeto para procesarlo (checksum/thumbnail/ffprobe) e insertar la fila.
 * Evita el límite de ~4.5MB que Vercel impone al body de sus funciones serverless.
 */
export async function POST(req: NextRequest) {
  const auth = await requireWorker(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase admin no configurado" }, { status: 500 });
  }

  const body = await req.json().catch(() => null);
  const { mediaId, storagePath, clientId, folderId, fileName, contentType } = body ?? {};

  if (
    typeof mediaId !== "string" ||
    typeof storagePath !== "string" ||
    typeof clientId !== "string" ||
    typeof fileName !== "string"
  ) {
    return NextResponse.json({ error: "mediaId, storagePath, clientId y fileName son requeridos" }, { status: 400 });
  }

  let buffer: Buffer;
  try {
    buffer = await downloadObject(storagePath);
  } catch (e) {
    const message = e instanceof Error ? e.message : "No se pudo leer el archivo subido";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const checksum = createHash("sha256").update(buffer).digest("hex");
  const type = resolveMediaType(contentType || "");

  let width: number | null = null;
  let height: number | null = null;
  let durationSeconds: number | null = null;
  let codec: string | null = null;
  let thumbnailPath: string | null = null;

  if (type === "video" || type === "audio") {
    const probe = await probeMedia(buffer, extensionOf(fileName));
    durationSeconds = probe.durationSeconds;
    codec = probe.codec;
    if (type === "video") {
      width = probe.width;
      height = probe.height;
    }
  }

  if (type === "image" || type === "gif") {
    try {
      const img = sharp(buffer, { animated: false });
      const metadata = await img.metadata();
      width = metadata.width ?? null;
      height = metadata.height ?? null;

      if (type === "image") {
        const thumbBuffer = await sharp(buffer)
          .resize({ width: THUMBNAIL_WIDTH, withoutEnlargement: true })
          .jpeg({ quality: 80 })
          .toBuffer();
        const candidateThumbnailPath = `${clientId}/thumbnails/${mediaId}.jpg`;
        try {
          await uploadObject(candidateThumbnailPath, thumbBuffer, "image/jpeg");
          thumbnailPath = candidateThumbnailPath;
        } catch {
          thumbnailPath = null;
        }
      }
    } catch {
      // Metadata/thumbnail son "best effort": un archivo raro no debe tumbar el upload.
    }
  }

  const { data, error } = await admin
    .from("signage_media")
    .insert({
      client_id: clientId,
      folder_id: typeof folderId === "string" && folderId ? folderId : null,
      type,
      name: fileName,
      storage_path: storagePath,
      thumbnail_url: thumbnailPath,
      width,
      height,
      duration_seconds: durationSeconds,
      codec,
      size_bytes: buffer.byteLength,
      checksum,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ media: data });
}
