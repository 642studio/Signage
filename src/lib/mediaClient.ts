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
