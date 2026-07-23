import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/services/supabase/admin";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: Promise<{ deviceUuid: string }> }) {
  const { deviceUuid } = await params;
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase admin no configurado" }, { status: 500 });
  }

  const { data: screen, error: screenError } = await admin
    .from("signage_screens")
    .select("id")
    .eq("device_uuid", deviceUuid)
    .maybeSingle();

  if (screenError) {
    return NextResponse.json({ error: screenError.message }, { status: 500 });
  }
  if (!screen) {
    return NextResponse.json({ error: "Pantalla no registrada" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const metrics = {
    cpu_percent: typeof body?.cpu_percent === "number" ? body.cpu_percent : null,
    ram_percent: typeof body?.ram_percent === "number" ? body.ram_percent : null,
    disk_percent: typeof body?.disk_percent === "number" ? body.disk_percent : null,
    temperature_c: typeof body?.temperature_c === "number" ? body.temperature_c : null,
    fps: typeof body?.fps === "number" ? body.fps : null,
  };

  await Promise.all([
    admin
      .from("signage_screens")
      .update({ status: "online", last_heartbeat_at: new Date().toISOString() })
      .eq("id", screen.id),
    admin.from("signage_screen_heartbeats").insert({ screen_id: screen.id, ...metrics }),
  ]);

  return NextResponse.json({ ok: true });
}
