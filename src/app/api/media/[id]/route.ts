import { NextRequest, NextResponse } from "next/server";
import { requireWorker } from "@/core/auth/api-context";
import { getSupabaseAdminClient } from "@/services/supabase/admin";
import { deleteObjects } from "@/services/storage/r2";

export const runtime = "nodejs";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireWorker(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase admin no configurado" }, { status: 500 });
  }

  const { id } = await params;

  const { data: media, error: fetchError } = await admin
    .from("signage_media")
    .select("storage_path,thumbnail_url")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }
  if (!media) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const keys = [media.storage_path, media.thumbnail_url].filter((k): k is string => Boolean(k));
  if (keys.length > 0) {
    try {
      await deleteObjects(keys);
    } catch (e) {
      const message = e instanceof Error ? e.message : "No se pudo borrar de R2";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  const { error: deleteError } = await admin.from("signage_media").delete().eq("id", id);
  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
