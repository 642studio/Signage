"use client";

import { supabase } from "@/services/supabase/client";

async function authHeaders(): Promise<HeadersInit> {
  const { data } = await supabase!.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Pide URLs firmadas de R2 para una lista de storage paths (server-side signing). */
export async function fetchSignedUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0 || !supabase) return {};

  const res = await fetch("/api/media/signed-urls", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ paths }),
  });
  if (!res.ok) return {};

  const body = await res.json();
  const urls = (body?.urls ?? {}) as Record<string, string | null>;
  return Object.fromEntries(Object.entries(urls).filter(([, v]) => v)) as Record<string, string>;
}

/**
 * Sube directo del navegador a R2 (URL firmada de PUT) y luego pide al servidor que
 * procese el archivo ya subido (checksum/thumbnail/ffprobe) e inserte la fila.
 * El archivo nunca pasa por nuestro servidor — evita el límite de ~4.5MB de Vercel.
 */
export async function uploadMedia(
  file: File,
  clientId: string,
  folderId?: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: "Supabase no configurado" };
  const headers = { "Content-Type": "application/json", ...(await authHeaders()) };

  const urlRes = await fetch("/api/media/upload-url", {
    method: "POST",
    headers,
    body: JSON.stringify({ clientId, fileName: file.name, contentType: file.type }),
  });
  if (!urlRes.ok) {
    const body = await urlRes.json().catch(() => ({}));
    return { ok: false, error: body?.error || `No se pudo iniciar la subida de ${file.name}` };
  }
  const { mediaId, storagePath, uploadUrl } = await urlRes.json();

  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!putRes.ok) {
    return { ok: false, error: `No se pudo subir ${file.name} a R2 (${putRes.status})` };
  }

  const finalizeRes = await fetch("/api/media/finalize", {
    method: "POST",
    headers,
    body: JSON.stringify({ mediaId, storagePath, clientId, folderId, fileName: file.name, contentType: file.type }),
  });
  if (!finalizeRes.ok) {
    const body = await finalizeRes.json().catch(() => ({}));
    return { ok: false, error: body?.error || `No se pudo procesar ${file.name}` };
  }

  return { ok: true };
}

export async function deleteMedia(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: "Supabase no configurado" };

  const res = await fetch(`/api/media/${id}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    return { ok: false, error: body?.error || "No se pudo eliminar" };
  }
  return { ok: true };
}
