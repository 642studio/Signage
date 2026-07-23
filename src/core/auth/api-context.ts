import type { NextRequest } from "next/server";
import { getSupabaseAdminClient } from "@/services/supabase/admin";

export type AppRoleExtended = "admin" | "worker" | "client" | "developer" | "operator" | "viewer";

export type AuthContext = {
  userId: string;
  email: string | null;
  role: AppRoleExtended;
  isWorkerOrAdmin: boolean;
  isAdmin: boolean;
  isClient: boolean;
  hasMembership: (clientId: string) => Promise<boolean>;
};

export type AuthResult =
  | { ok: true; ctx: AuthContext }
  | { ok: false; status: 401 | 403 | 500; error: string };

function extractToken(req: NextRequest): string | null {
  const h = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!h) return null;
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

/**
 * Verifica Authorization: Bearer <token> contra el mismo proyecto Supabase
 * de 642-Core, resuelve profiles.role y devuelve helpers de acceso.
 */
export async function getAuthContext(req: NextRequest): Promise<AuthResult> {
  const admin = getSupabaseAdminClient();
  if (!admin) return { ok: false, status: 500, error: "Supabase admin no configurado" };

  const token = extractToken(req);
  if (!token) return { ok: false, status: 401, error: "Token requerido" };

  const userRes = await admin.auth.getUser(token);
  const user = userRes.data?.user;
  if (userRes.error || !user) {
    return { ok: false, status: 401, error: "Token inválido" };
  }

  const profileRes = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = ((profileRes.data?.role as AppRoleExtended | undefined) ?? "viewer") as AppRoleExtended;
  const isWorkerOrAdmin = role === "admin" || role === "worker" || role === "developer" || role === "operator";
  const isAdmin = role === "admin";
  const isClient = role === "client";

  const hasMembership = async (clientId: string): Promise<boolean> => {
    if (isWorkerOrAdmin) return true;
    const { data } = await admin
      .from("client_memberships")
      .select("id")
      .eq("user_id", user.id)
      .eq("client_id", clientId)
      .maybeSingle();
    return Boolean(data);
  };

  return {
    ok: true,
    ctx: {
      userId: user.id,
      email: user.email ?? null,
      role,
      isWorkerOrAdmin,
      isAdmin,
      isClient,
      hasMembership,
    },
  };
}

/** Atajo: exige worker/admin. Cliente o anónimo → 403/401. */
export async function requireWorker(req: NextRequest): Promise<AuthResult> {
  const res = await getAuthContext(req);
  if (!res.ok) return res;
  if (!res.ctx.isWorkerOrAdmin) {
    return { ok: false, status: 403, error: "Permiso denegado" };
  }
  return res;
}

/** Atajo: exige acceso a un cliente (worker/admin o membership). */
export async function requireClientAccess(
  req: NextRequest,
  clientId: string,
): Promise<AuthResult> {
  const res = await getAuthContext(req);
  if (!res.ok) return res;
  if (!res.ctx.isWorkerOrAdmin && !(await res.ctx.hasMembership(clientId))) {
    return { ok: false, status: 403, error: "Sin acceso a este cliente" };
  }
  return res;
}
