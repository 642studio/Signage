import { NextRequest, NextResponse } from "next/server";
import { requireWorker } from "@/core/auth/api-context";
import { getSignedDownloadUrl } from "@/services/storage/r2";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const auth = await requireWorker(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json().catch(() => null);
  const paths: unknown = body?.paths;
  if (!Array.isArray(paths) || paths.some((p) => typeof p !== "string")) {
    return NextResponse.json({ error: "paths debe ser un array de strings" }, { status: 400 });
  }

  const entries = await Promise.all(
    (paths as string[]).map(async (path) => {
      try {
        const url = await getSignedDownloadUrl(path);
        return [path, url] as const;
      } catch {
        return [path, null] as const;
      }
    }),
  );

  return NextResponse.json({ urls: Object.fromEntries(entries) });
}
