import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireWorker } from "@/core/auth/api-context";
import { getSignedUploadUrl } from "@/services/storage/r2";

export const runtime = "nodejs";

function sanitizeFilename(name: string) {
  return name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
}

export async function POST(req: NextRequest) {
  const auth = await requireWorker(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json().catch(() => null);
  const clientId = body?.clientId;
  const fileName = body?.fileName;
  const contentType = body?.contentType;

  if (typeof clientId !== "string" || !clientId || typeof fileName !== "string" || !fileName) {
    return NextResponse.json({ error: "clientId y fileName son requeridos" }, { status: 400 });
  }

  const mediaId = randomUUID();
  const storagePath = `${clientId}/${mediaId}-${sanitizeFilename(fileName)}`;

  try {
    const uploadUrl = await getSignedUploadUrl(storagePath, contentType || "application/octet-stream");
    return NextResponse.json({ mediaId, storagePath, uploadUrl });
  } catch (e) {
    const message = e instanceof Error ? e.message : "No se pudo generar la URL de subida";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
